import type { NestExpressApplication } from '@nestjs/platform-express';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  ActionDetail,
  BilanCloture,
  DecisionDetail,
  ListeReunions,
  PointDiversDetail,
  ProjetDetail,
  ReunionDetail,
  SeanceReunion,
} from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const decaler = (jours: number) => dateDuJour(new Date(Date.now() + jours * 86_400_000));

/**
 * Étape 3 : un cycle complet de réunions (F3, F5, RG-20 à RG-27). Les tests s'enchaînent
 * comme deux vraies séances : réunion n° 1, évolutions des projets, réunion n° 2.
 */
describe('Réunions et actions', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let evenements: string[];
  let coordinateur: TestAgent;
  let awa: TestAgent;
  let moussa: TestAgent;
  let membre: TestAgent;
  let idAwa: string;
  let idMoussa: string;
  let idMembre: string;

  const fiche = (surcharge: Record<string, unknown> = {}) => ({
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 50,
    faitMarquant: 'Avancement régulier',
    dateDebut: '2026-01-05',
    dateFinPrevue: '2027-03-15',
    ...surcharge,
  });

  const creerProjet = async (nom: string, responsableId: string, avancement = 40) =>
    (
      await coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-03-15',
          responsablePrincipalId: responsableId,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement,
        })
        .expect(201)
    ).body as ProjetDetail;

  const seance = async (numero: number, agent = coordinateur) =>
    (await agent.get(`/api/v1/reunions/${numero}/seance`).expect(200)).body as SeanceReunion;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
    evenements = [];
    app.get(EventEmitter2).onAny((nom) => evenements.push(String(nom)));
    await creerUtilisateur(app, {
      prenom: 'Mariama',
      nom: 'Diouf',
      email: 'coordinateur@pilot-dpi.test',
      role: 'COORDINATEUR',
    });
    idAwa = (
      await creerUtilisateur(app, {
        prenom: 'Awa',
        nom: 'Diallo',
        email: 'awa.diallo@pilot-dpi.test',
        role: 'RESPONSABLE',
      })
    ).id;
    idMoussa = (
      await creerUtilisateur(app, {
        prenom: 'Moussa',
        nom: 'Sarr',
        email: 'moussa.sarr@pilot-dpi.test',
        role: 'RESPONSABLE',
      })
    ).id;
    idMembre = (
      await creerUtilisateur(app, {
        prenom: 'Khady',
        nom: 'Ndiaye',
        email: 'khady.ndiaye@pilot-dpi.test',
        role: 'MEMBRE',
      })
    ).id;
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');
    moussa = await connecter(app, 'moussa.sarr@pilot-dpi.test');
    membre = await connecter(app, 'khady.ndiaye@pilot-dpi.test');

    await creerProjet('SIGNA Banque', idAwa, 80); // P001
    await creerProjet('Portail Emploi', idMoussa, 60); // P002
    await creerProjet('Orbis Entreprise', idAwa, 90); // P003
  });

  afterAll(async () => {
    await app.close();
  });

  describe('planification', () => {
    it('le coordinateur planifie : tous les utilisateurs actifs sont invités', async () => {
      const reunion = (
        await coordinateur
          .post('/api/v1/reunions')
          .send({ date: '2026-12-18T10:00:00.000Z', lieu: 'Salle Dakar' })
          .expect(201)
      ).body as ReunionDetail;
      expect(reunion).toMatchObject({
        numero: 1,
        statut: 'PLANIFIEE',
        titre: 'Réunion de coordination DPI',
        lieu: 'Salle Dakar',
      });
      expect(reunion.participants).toHaveLength(4);
      expect(evenements).toContain('reunion.planifiee');
    });

    it('un responsable ou un membre ne planifie pas (403) mais voit les réunions', async () => {
      await awa.post('/api/v1/reunions').send({ date: '2026-12-18T10:00:00.000Z' }).expect(403);
      const liste = (await membre.get('/api/v1/reunions').expect(200)).body as ListeReunions;
      expect(liste.planifiees.map((r) => r.numero)).toEqual([1]);
    });

    it('le coordinateur pointe un excusé', async () => {
      const reunion = (
        await coordinateur
          .put(`/api/v1/reunions/1/participants/${idMembre}/presence`)
          .send({ presence: 'EXCUSE' })
          .expect(200)
      ).body as ReunionDetail;
      expect(reunion.participants.find((p) => p.id === idMembre)?.presence).toBe('EXCUSE');
    });

    it('une réunion planifiée n’a pas encore de séance (409)', async () => {
      await coordinateur.get('/api/v1/reunions/1/seance').expect(409);
    });
  });

  describe('réunion n° 1', () => {
    it('RG-21 : à l’ouverture, un point par projet concerné ; pas de réunion de référence', async () => {
      const s = (await coordinateur.post('/api/v1/reunions/1/ouverture').expect(200))
        .body as SeanceReunion;
      expect(s.reunion).toMatchObject({ statut: 'EN_COURS', reunionPrecedente: null });
      expect(s.projets.map((p) => p.code)).toEqual(['P001', 'P002', 'P003']);
      expect(s.projets[0]).toMatchObject({ avant: null, nouveau: false, traite: false });
    });

    it('RG-20 : une seule réunion en cours à la fois (409)', async () => {
      await coordinateur
        .post('/api/v1/reunions')
        .send({ date: '2027-01-08T10:00:00.000Z' })
        .expect(201);
      const reponse = await coordinateur.post('/api/v1/reunions/2/ouverture').expect(409);
      expect(reponse.body.message).toMatch(/n° 1 est déjà en cours/);
    });

    it('les notes d’un projet s’enregistrent champ par champ', async () => {
      await coordinateur
        .patch('/api/v1/reunions/1/projets/P001')
        .send({ pointsAbordes: 'Recette validée.' })
        .expect(204);
      await coordinateur
        .patch('/api/v1/reunions/1/projets/P001')
        .send({ blocagesEvoques: 'Serveur de production.', traite: true })
        .expect(204);
      const p = (await seance(1)).projets[0]!;
      expect(p).toMatchObject({
        pointsAbordes: 'Recette validée.',
        blocagesEvoques: 'Serveur de production.',
        traite: true,
      });
    });

    it('seul le coordinateur prend des notes (403)', async () => {
      await awa.patch('/api/v1/reunions/1/projets/P001').send({ traite: false }).expect(403);
    });

    it('décision, action et point divers saisis en séance', async () => {
      const decision = (
        await coordinateur
          .post('/api/v1/reunions/1/decisions')
          .send({ libelle: 'Mise en production partielle autorisée', projet: 'P001' })
          .expect(201)
      ).body as DecisionDetail;
      expect(decision.projet).toEqual({ code: 'P001', nom: 'SIGNA Banque' });

      const action = (
        await coordinateur
          .post('/api/v1/reunions/1/actions')
          .send({
            libelle: 'Obtenir une date de livraison du serveur',
            responsableId: idMoussa,
            echeance: decaler(5),
            projet: 'P001',
            decisionId: decision.id,
          })
          .expect(201)
      ).body as ActionDetail;
      expect(action).toMatchObject({
        statut: 'A_FAIRE',
        projet: { code: 'P001' },
        reunionOrigine: { numero: 1 },
        decisionId: decision.id,
        enRetard: false,
      });
      expect(evenements).toContain('action.creee');

      await coordinateur
        .post('/api/v1/reunions/1/actions')
        .send({ libelle: 'Relancer le fournisseur', responsableId: idAwa, echeance: decaler(10) })
        .expect(201);

      const point = (
        await coordinateur
          .post('/api/v1/reunions/1/points-divers')
          .send({ sujet: 'Congés de fin d’année' })
          .expect(201)
      ).body as PointDiversDetail;
      expect(point).toMatchObject({ ordre: 1, contenu: null });

      const s = await seance(1);
      expect(s.decisions).toHaveLength(1);
      expect(s.actions).toHaveLength(2);
      expect(s.pointsDivers).toHaveLength(1);
      expect(s.projets[0]!.actionsOuvertes.map((a) => a.libelle)).toEqual([
        'Obtenir une date de livraison du serveur',
      ]);
    });

    it('l’action créée en séance est historisée avec le coordinateur pour auteur (trigger)', async () => {
      const action = await prisma.action.findFirstOrThrow({
        where: { libelle: 'Relancer le fournisseur' },
      });
      const ligne = await prisma.historique.findFirstOrThrow({
        where: { entite: 'actions', entiteId: action.id, operation: 'CREATION' },
        include: { auteur: true },
      });
      expect(ligne.auteur?.email).toBe('coordinateur@pilot-dpi.test');
    });

    it('une échéance passée est refusée', async () => {
      await coordinateur
        .post('/api/v1/reunions/1/actions')
        .send({ libelle: 'Trop tard', responsableId: idAwa, echeance: '2020-01-01' })
        .expect(400);
    });

    it('RG-23 et RG-24 : clôture malgré des projets non traités, photo de tous les projets', async () => {
      const bilan = (await coordinateur.post('/api/v1/reunions/1/cloture').expect(200))
        .body as BilanCloture;
      expect(bilan).toEqual({
        numero: 1,
        projetsPhotographies: 3,
        traites: 1,
        nonTraites: [
          { code: 'P002', nom: 'Portail Emploi' },
          { code: 'P003', nom: 'Orbis Entreprise' },
        ],
        decisions: 1,
        actions: 2,
      });
      expect(evenements).toContain('reunion.cloturee');
      const reunion = await prisma.reunion.findUniqueOrThrow({ where: { numero: 1 } });
      expect(reunion.statut).toBe('CLOTUREE');
      expect(reunion.clotureeAt).not.toBeNull();
      expect(await prisma.snapshotProjet.count({ where: { reunionId: reunion.id } })).toBe(3);
    });

    it('RG-25 : une réunion clôturée n’est plus modifiable', async () => {
      const reponse = await coordinateur
        .patch('/api/v1/reunions/1/projets/P002')
        .send({ traite: true })
        .expect(422);
      expect(reponse.body).toMatchObject({ code: 'REGLE_METIER', regle: 'RG-25' });
      await coordinateur
        .post('/api/v1/reunions/1/decisions')
        .send({ libelle: 'Après coup' })
        .expect(422);
      await coordinateur.post('/api/v1/reunions/1/cloture').expect(422);
    });

    it('la séance clôturée reste lisible, avec ses notes', async () => {
      const s = await seance(1, membre);
      expect(s.reunion.statut).toBe('CLOTUREE');
      expect(s.projets[0]!.pointsAbordes).toBe('Recette validée.');
    });
  });

  describe('entre deux réunions : actions (F5, RG-27)', () => {
    let actionMoussa: ActionDetail;

    it('« Mes actions » : les actions ouvertes de l’utilisateur connecté', async () => {
      const actions = (
        await moussa.get('/api/v1/actions?responsable=moi&statut=ouvertes').expect(200)
      ).body as ActionDetail[];
      expect(actions.map((a) => a.libelle)).toEqual(['Obtenir une date de livraison du serveur']);
      actionMoussa = actions[0]!;
    });

    it('un responsable ne change pas le statut de l’action d’un autre (403)', async () => {
      await awa.patch(`/api/v1/actions/${actionMoussa.id}`).send({ statut: 'FAITE' }).expect(403);
    });

    it('seul le coordinateur change l’échéance (403)', async () => {
      await moussa
        .patch(`/api/v1/actions/${actionMoussa.id}`)
        .send({ echeance: decaler(30) })
        .expect(403);
    });

    it('RG-27 : une action annulée exige un commentaire', async () => {
      const reponse = await moussa
        .patch(`/api/v1/actions/${actionMoussa.id}`)
        .send({ statut: 'ANNULEE' })
        .expect(400);
      expect(reponse.body.details).toEqual([expect.objectContaining({ champ: 'commentaire' })]);
    });

    it('RG-27 : une action faite enregistre sa date de réalisation', async () => {
      const faite = (
        await moussa
          .patch(`/api/v1/actions/${actionMoussa.id}`)
          .send({ statut: 'FAITE' })
          .expect(200)
      ).body as ActionDetail;
      expect(faite.statut).toBe('FAITE');
      expect(faite.dateRealisation).not.toBeNull();
      expect(evenements).toContain('action.statut-change');
      const rouverte = (
        await moussa
          .patch(`/api/v1/actions/${actionMoussa.id}`)
          .send({ statut: 'EN_COURS' })
          .expect(200)
      ).body as ActionDetail;
      expect(rouverte.dateRealisation).toBeNull();
      await moussa
        .patch(`/api/v1/actions/${actionMoussa.id}`)
        .send({ statut: 'FAITE' })
        .expect(200);
    });

    it('les projets évoluent : passage au rouge, recul, fin, nouveau projet', async () => {
      await awa
        .put('/api/v1/projets/P001/fiche')
        .send(
          fiche({
            meteo: 'ROUGE',
            avancement: 98,
            dateFinPrevue: '2027-04-15',
            faitMarquant: 'Serveur toujours pas livré',
            nouvelleAction: {
              libelle: 'Escalader au directeur',
              responsableId: idAwa,
              echeance: decaler(7),
            },
          }),
        )
        .expect(200);
      await moussa
        .put('/api/v1/projets/P002/fiche')
        .send(fiche({ avancement: 55 }))
        .expect(200);
      await awa
        .put('/api/v1/projets/P003/fiche')
        .send(fiche({ statut: 'TERMINE', meteo: null, avancement: 100 }))
        .expect(200);
      await creerProjet('Portail Citoyen', idMoussa, 5); // P004
    });
  });

  describe('réunion n° 2', () => {
    it('RG-21 et RG-22 : référence figée, nouveaux puis rouges, projet terminé annoncé', async () => {
      const s = (await coordinateur.post('/api/v1/reunions/2/ouverture').expect(200))
        .body as SeanceReunion;
      expect(s.reunion.reunionPrecedente?.numero).toBe(1);
      expect(s.projets.map((p) => p.code)).toEqual(['P004', 'P001', 'P002', 'P003']);
    });

    it('le delta montre le mouvement depuis la réunion n° 1', async () => {
      const [p004, p001, p002, p003] = (await seance(2)).projets;
      expect(p004).toMatchObject({ nouveau: true, avant: null, ecartAvancement: null });
      expect(p001).toMatchObject({
        nouveau: false,
        avant: { meteo: 'VERT', avancement: 80, dateFinPrevue: '2027-03-15' },
        etat: { meteo: 'ROUGE', avancement: 98, dateFinPrevue: '2027-04-15' },
        ecartAvancement: 18,
        glissementJours: 31,
        meteoDegradee: true,
        recul: false,
        faitMarquant: 'Serveur toujours pas livré',
      });
      expect(p002).toMatchObject({ ecartAvancement: -5, recul: true });
      expect(p003!.etat.statut).toBe('TERMINE');
    });

    it('RG-26 : les actions non soldées d’avant la réunion apparaissent en tête', async () => {
      const { actionsPrecedentes } = await seance(2);
      expect(actionsPrecedentes.reunion?.numero).toBe(1);
      expect(actionsPrecedentes.bilan).toEqual({
        faites: 1,
        enCours: 0,
        aFaire: 1,
        enRetard: 0,
        annulees: 0,
      });
      expect(actionsPrecedentes.ouvertes.map((a) => a.libelle).sort()).toEqual([
        'Escalader au directeur',
        'Relancer le fournisseur',
      ]);
    });

    it('RG-22 : l’animateur réordonne ; un ordre incomplet est refusé', async () => {
      await coordinateur
        .put('/api/v1/reunions/2/ordre')
        .send({ codes: ['P001', 'P004'] })
        .expect(400);
      const s = (
        await coordinateur
          .put('/api/v1/reunions/2/ordre')
          .send({ codes: ['P001', 'P004', 'P003', 'P002'] })
          .expect(200)
      ).body as SeanceReunion;
      expect(s.projets.map((p) => p.code)).toEqual(['P001', 'P004', 'P003', 'P002']);
    });

    it('une action saisie par erreur en séance se retire', async () => {
      const action = (
        await coordinateur
          .post('/api/v1/reunions/2/actions')
          .send({ libelle: 'Doublon', responsableId: idAwa, echeance: decaler(3) })
          .expect(201)
      ).body as ActionDetail;
      await coordinateur.delete(`/api/v1/reunions/2/actions/${action.id}`).expect(204);
      const ancienne = await prisma.action.findFirstOrThrow({
        where: { libelle: 'Relancer le fournisseur' },
      });
      // Une action d'une autre réunion ne se retire pas d'ici
      await coordinateur.delete(`/api/v1/reunions/2/actions/${ancienne.id}`).expect(404);
    });

    it('la liste des réunions montre la séance en cours et le bilan des passées', async () => {
      const liste = (await coordinateur.get('/api/v1/reunions').expect(200)).body as ListeReunions;
      expect(liste.enCours?.numero).toBe(2);
      expect(liste.passees).toEqual([
        expect.objectContaining({
          numero: 1,
          nbProjets: 3,
          nbTraites: 1,
          nbDecisions: 1,
          nbActions: 2,
        }),
      ]);
    });
  });
});
