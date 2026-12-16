import type { NestExpressApplication } from '@nestjs/platform-express';
import type {
  BlocageDetail,
  HistoriqueProjet,
  JalonDetail,
  Page,
  ProjetDetail,
  ProjetResume,
  RisqueDetail,
} from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

/** Étape 2 : mise à jour de la fiche (F2), jalons, risques, blocages, historique (F7). */
describe('Mise à jour d’un projet et historique', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let coordinateur: TestAgent;
  let awa: TestAgent;
  let moussa: TestAgent;
  let membre: TestAgent;
  let idAwa: string;
  let idMoussa: string;
  let idCoordinateur: string;

  const ficheValide = (surcharge: Record<string, unknown> = {}) => ({
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 80,
    faitMarquant: 'Recette en cours',
    dateDebut: '2026-01-05',
    dateFinPrevue: '2027-06-30',
    ...surcharge,
  });

  const creerProjet = async (nom: string, responsableId: string) =>
    (
      await coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-06-30',
          responsablePrincipalId: responsableId,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement: 40,
          budgetPrevu: 25_000_000,
        })
        .expect(201)
    ).body as ProjetDetail;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
    idCoordinateur = (
      await creerUtilisateur(app, {
        prenom: 'Mariama',
        nom: 'Diouf',
        email: 'coordinateur@pilot-dpi.test',
        role: 'COORDINATEUR',
      })
    ).id;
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
    await creerUtilisateur(app, {
      prenom: 'Ibou',
      nom: 'Kane',
      email: 'ibou.kane@pilot-dpi.test',
      role: 'MEMBRE',
    });
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');
    moussa = await connecter(app, 'moussa.sarr@pilot-dpi.test');
    membre = await connecter(app, 'ibou.kane@pilot-dpi.test');

    await creerProjet('Portail Emploi', idAwa); // P001
    await creerProjet('SIGNA Banque', idMoussa); // P002
  });

  afterAll(async () => {
    await app.close();
  });

  describe('mise à jour de la fiche (F2)', () => {
    it('le responsable met à jour sa fiche : valeurs enregistrées, fiche validée', async () => {
      const avant = Date.now();
      const fiche = (await awa.put('/api/v1/projets/P001/fiche').send(ficheValide()).expect(200))
        .body as ProjetDetail;
      expect(fiche).toMatchObject({ avancement: 80, faitMarquant: 'Recette en cours' });
      expect(new Date(fiche.derniereMiseAJour!).getTime()).toBeGreaterThanOrEqual(avant - 1000);
      expect(fiche.ficheAJour).toBe(true);
      expect(fiche).not.toHaveProperty('budgetPrevu');
    });

    it('l’historique porte le bon auteur, écrit par le trigger', async () => {
      const projet = await prisma.projet.findUniqueOrThrow({ where: { code: 'P001' } });
      const ligne = await prisma.historique.findFirstOrThrow({
        where: { entite: 'projets', entiteId: projet.id, champ: 'avancement' },
        orderBy: { dateModification: 'desc' },
      });
      expect(ligne).toMatchObject({
        ancienneValeur: '40',
        nouvelleValeur: '80',
        auteurId: idAwa,
      });
    });

    it('un responsable ne met pas à jour le projet d’un autre, un membre aucun (403)', async () => {
      await awa.put('/api/v1/projets/P002/fiche').send(ficheValide()).expect(403);
      await membre.put('/api/v1/projets/P001/fiche').send(ficheValide()).expect(403);
      await membre.post('/api/v1/projets/P001/fiche/validation').expect(403);
    });

    it('le coordinateur met à jour n’importe quelle fiche', async () => {
      await coordinateur
        .put('/api/v1/projets/P002/fiche')
        .send(ficheValide({ avancement: 55 }))
        .expect(200);
    });

    it('en-tête : météo « depuis » la création et dernière mise à jour par son auteur (historique)', async () => {
      const p1 = (await awa.get('/api/v1/projets/P001').expect(200)).body as ProjetDetail;
      // Météo restée verte : elle date de la création du projet
      const ecart = Math.abs(Date.parse(p1.meteoDepuis!) - Date.parse(p1.createdAt));
      expect(ecart).toBeLessThan(1000);
      expect(p1.derniereMiseAJourPar).toEqual({ id: idAwa, prenom: 'Awa', nom: 'Diallo' });
      const p2 = (await moussa.get('/api/v1/projets/P002').expect(200)).body as ProjetDetail;
      expect(p2.derniereMiseAJourPar).toMatchObject({ id: idCoordinateur, prenom: 'Mariama' });
    });

    it('RG-07 : un passage au rouge sans action ouverte est refusé avec un message clair', async () => {
      const reponse = await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ meteo: 'ROUGE', faitMarquant: '' }))
        .expect(422);
      expect(reponse.body).toMatchObject({ code: 'REGLE_METIER', regle: 'RG-07' });
      expect(reponse.body.message).toMatch(/rouge/);
      expect(reponse.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ champ: 'faitMarquant' }),
          expect.objectContaining({ champ: 'meteo' }),
        ]),
      );
      const projet = await prisma.projet.findUniqueOrThrow({ where: { code: 'P001' } });
      expect(projet.meteo).toBe('VERT');
    });

    it('RG-07 : l’action créée sur place rend le passage au rouge possible', async () => {
      const avantRouge = Date.now();
      const fiche = (
        await awa
          .put('/api/v1/projets/P001/fiche')
          .send(
            ficheValide({
              meteo: 'ROUGE',
              avancement: 98,
              faitMarquant: 'Serveur de recette indisponible',
              nouvelleAction: {
                libelle: 'Relancer l’équipe infrastructure',
                responsableId: idAwa,
                echeance: '2027-01-15',
              },
            }),
          )
          .expect(200)
      ).body as ProjetDetail;
      expect(fiche.meteo).toBe('ROUGE');
      // « Rouge depuis le … » : date du passage au rouge, lue dans l'historique
      expect(new Date(fiche.meteoDepuis!).getTime()).toBeGreaterThanOrEqual(avantRouge - 1000);
      expect(fiche.actionsOuvertes).toEqual([
        expect.objectContaining({
          libelle: 'Relancer l’équipe infrastructure',
          echeance: '2027-01-15',
          responsable: expect.objectContaining({ id: idAwa }),
        }),
      ]);
      // L'action est historisée avec le même auteur
      const action = await prisma.action.findFirstOrThrow({ where: { projet: { code: 'P001' } } });
      const ligne = await prisma.historique.findFirstOrThrow({
        where: { entite: 'actions', entiteId: action.id, operation: 'CREATION' },
      });
      expect(ligne.auteurId).toBe(idAwa);
    });

    it('refuse une action à l’échéance passée', async () => {
      const reponse = await moussa
        .put('/api/v1/projets/P002/fiche')
        .send(
          ficheValide({
            meteo: 'ORANGE',
            nouvelleAction: { libelle: 'X', responsableId: idMoussa, echeance: '2020-01-01' },
          }),
        )
        .expect(400);
      expect(reponse.body.details[0].champ).toBe('nouvelleAction.echeance');
    });

    it('RG-01 : un projet terminé doit être à 100 %', async () => {
      const reponse = await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ statut: 'TERMINE', avancement: 90, meteo: 'ROUGE' }))
        .expect(422);
      expect(reponse.body).toMatchObject({ regle: 'RG-01', details: [{ champ: 'avancement' }] });
    });

    it('RG-03 et RG-06 : dates incohérentes, météo manquante', async () => {
      const dates = await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ meteo: 'ROUGE', dateFinPrevue: '2025-12-31' }))
        .expect(422);
      expect(dates.body.regle).toBe('RG-03');
      const meteo = await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ meteo: null }))
        .expect(422);
      expect(meteo.body.regle).toBe('RG-06');
    });

    it('RG-02 : un avancement hors bornes est refusé dès la validation (400)', async () => {
      await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ avancement: 120 }))
        .expect(400);
    });

    it('RG-08 : le passage à « Terminé » renseigne la fin réelle, le retour l’efface', async () => {
      const termine = (
        await moussa
          .put('/api/v1/projets/P002/fiche')
          .send(ficheValide({ statut: 'TERMINE', avancement: 100, meteo: null }))
          .expect(200)
      ).body as ProjetDetail;
      expect(termine.dateFinReelle).toBe(dateDuJour(new Date()));
      const repris = (
        await moussa
          .put('/api/v1/projets/P002/fiche')
          .send(ficheValide({ avancement: 100 }))
          .expect(200)
      ).body as ProjetDetail;
      expect(repris.dateFinReelle).toBeNull();
      expect(repris.anomalies).toContain('TERMINE_OU_MAINTENANCE_A_VERIFIER');
    });
  });

  describe('« Rien de nouveau »', () => {
    it('valide la fiche sans rien changer d’autre', async () => {
      const avant = await prisma.projet.findUniqueOrThrow({ where: { code: 'P001' } });
      await new Promise((r) => setTimeout(r, 20));
      const fiche = (await awa.post('/api/v1/projets/P001/fiche/validation').expect(200))
        .body as ProjetDetail;
      expect(new Date(fiche.derniereMiseAJour!).getTime()).toBeGreaterThan(
        avant.derniereMiseAJour!.getTime(),
      );
      expect(fiche.avancement).toBe(avant.avancement);
      const historique = (await awa.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      expect(historique.evenements[0]).toMatchObject({
        entite: 'projets',
        validation: true,
        changements: [],
        auteur: { prenom: 'Awa' },
      });
    });

    it('refuse de valider une fiche qui ne respecte pas les règles (RG-06)', async () => {
      await prisma.projet.update({ where: { code: 'P002' }, data: { meteo: null } });
      const reponse = await moussa.post('/api/v1/projets/P002/fiche/validation').expect(422);
      expect(reponse.body.regle).toBe('RG-06');
      expect(reponse.body.message).toMatch(/ne peut pas être validée/);
    });
  });

  describe('informations du coordinateur et responsables (F1)', () => {
    it('le coordinateur modifie le budget ; un responsable ne le peut pas (RG-12)', async () => {
      const fiche = (
        await coordinateur
          .patch('/api/v1/projets/P001')
          .send({ budgetConsomme: 3_000_000, priorite: 'HAUTE' })
          .expect(200)
      ).body as ProjetDetail;
      expect(fiche).toMatchObject({ budgetConsomme: 3_000_000, priorite: 'HAUTE' });
      await awa.patch('/api/v1/projets/P001').send({ budgetConsomme: 1 }).expect(403);
    });

    it('RG-12 : le budget n’apparaît pas dans l’historique d’un responsable', async () => {
      const pourC = (await coordinateur.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      const champsC = pourC.evenements.flatMap((e) => e.changements.map((c) => c.champ));
      expect(champsC).toContain('budget_consomme');
      const pourR = await awa.get('/api/v1/projets/P001/historique').expect(200);
      const champsR = (pourR.body as HistoriqueProjet).evenements.flatMap((e) =>
        e.changements.map((c) => c.champ),
      );
      expect(champsR).not.toContain('budget_consomme');
      expect(champsR).not.toContain('budget_prevu');
      expect(pourR.text).not.toContain('3000000');
    });

    it('le coordinateur change les responsables ; l’historique nomme les personnes', async () => {
      const fiche = (
        await coordinateur
          .put('/api/v1/projets/P001/responsables')
          .send({ responsablePrincipalId: idMoussa, coResponsableIds: [idAwa] })
          .expect(200)
      ).body as ProjetDetail;
      expect(fiche.responsables.map((r) => [r.prenom, r.principal])).toEqual([
        ['Moussa', true],
        ['Awa', false],
      ]);
      const historique = (await coordinateur.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      const objets = historique.evenements
        .filter((e) => e.entite === 'projet_responsables')
        .map((e) => `${e.operation} ${e.objet}`);
      expect(objets).toEqual(
        expect.arrayContaining([
          'SUPPRESSION Awa DIALLO (principal)',
          'CREATION Awa DIALLO (co-responsable)',
          'CREATION Moussa SARR (principal)',
        ]),
      );
      // Co-responsable, Awa garde le droit de mettre à jour
      await awa.post('/api/v1/projets/P001/fiche/validation').expect(200);
    });

    it('RG-04 et droits : principal aussi co-responsable refusé, responsable refusé', async () => {
      await coordinateur
        .put('/api/v1/projets/P001/responsables')
        .send({ responsablePrincipalId: idAwa, coResponsableIds: [idAwa] })
        .expect(400);
      await awa
        .put('/api/v1/projets/P001/responsables')
        .send({ responsablePrincipalId: idAwa })
        .expect(403);
    });
  });

  describe('jalons et risques', () => {
    let jalon: JalonDetail;

    it('le responsable ajoute un jalon, puis le marque atteint (fin réelle du jour)', async () => {
      jalon = (
        await awa
          .post('/api/v1/projets/P001/jalons')
          .send({ libelle: 'Recette utilisateur', dateFinPrevue: '2027-02-15' })
          .expect(201)
      ).body as JalonDetail;
      expect(jalon).toMatchObject({ statut: 'A_VENIR', ordre: 0, dateFinReelle: null });
      const atteint = (
        await awa.patch(`/api/v1/jalons/${jalon.id}`).send({ statut: 'ATTEINT' }).expect(200)
      ).body as JalonDetail;
      expect(atteint.dateFinReelle).toBe(dateDuJour(new Date()));
    });

    it('RG-03 sur un jalon, et pas de jalon sur le projet d’un autre', async () => {
      const reponse = await awa
        .patch(`/api/v1/jalons/${jalon.id}`)
        .send({ dateDebut: '2027-03-01' })
        .expect(422);
      expect(reponse.body.regle).toBe('RG-03');
      await awa
        .post('/api/v1/projets/P002/jalons')
        .send({ libelle: 'Non', dateFinPrevue: '2027-02-15' })
        .expect(403);
    });

    it('le responsable ajoute un risque puis le clôt', async () => {
      const risque = (
        await awa
          .post('/api/v1/projets/P001/risques')
          .send({ libelle: 'Départ du chef de projet client', niveau: 'ELEVE' })
          .expect(201)
      ).body as RisqueDetail;
      const clos = (
        await awa.patch(`/api/v1/risques/${risque.id}`).send({ statut: 'CLOS' }).expect(200)
      ).body as RisqueDetail;
      expect(clos.dateCloture).not.toBeNull();
      const fiche = (await awa.get('/api/v1/projets/P001').expect(200)).body as ProjetDetail;
      expect(fiche.jalons).toHaveLength(1);
      expect(fiche.risques[0]).toMatchObject({ statut: 'CLOS' });
    });

    it('l’historique décrit les jalons et risques avec des libellés lisibles', async () => {
      const historique = (await awa.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      const jalonAtteint = historique.evenements.find(
        (e) => e.entite === 'jalons' && e.operation === 'MODIFICATION',
      );
      expect(jalonAtteint).toMatchObject({
        objet: 'Recette utilisateur',
        auteur: { prenom: 'Awa' },
      });
      expect(jalonAtteint?.changements).toEqual(
        expect.arrayContaining([
          {
            champ: 'statut',
            libelle: 'Statut',
            type: 'statutJalon',
            avant: 'A_VENIR',
            apres: 'ATTEINT',
          },
        ]),
      );
      const avancement = historique.evenements
        .flatMap((e) => e.changements)
        .find((c) => c.champ === 'avancement' && c.avant === '40');
      expect(avancement).toMatchObject({ libelle: 'Avancement', type: 'pourcentage', apres: '80' });
    });
  });

  describe('blocages', () => {
    let blocage: BlocageDetail;

    it('le responsable déclare un blocage sur son projet', async () => {
      blocage = (
        await awa
          .post('/api/v1/blocages')
          .send({
            libelle: 'Serveurs de déploiement',
            categorie: 'INFRASTRUCTURE',
            projets: ['P001'],
          })
          .expect(201)
      ).body as BlocageDetail;
      expect(blocage).toMatchObject({ transverse: false, statut: 'OUVERT' });
      expect(blocage.projets.map((p) => p.code)).toEqual(['P001']);
    });

    it('rattaché à un second projet, il devient transverse', async () => {
      const lie = (await moussa.put(`/api/v1/blocages/${blocage.id}/projets/P002`).expect(200))
        .body as BlocageDetail;
      expect(lie.transverse).toBe(true);
      const transverses = (await membre.get('/api/v1/blocages?transverse=true').expect(200))
        .body as BlocageDetail[];
      expect(transverses.map((b) => b.id)).toEqual([blocage.id]);
      const fiche = (await moussa.get('/api/v1/projets/P002').expect(200)).body as ProjetDetail;
      expect(fiche.blocagesOuverts[0]?.projets.map((p) => p.code)).toEqual(['P001', 'P002']);
    });

    it('droits : blocage général réservé au coordinateur, projet d’un autre refusé', async () => {
      await awa.post('/api/v1/blocages').send({ libelle: 'Général' }).expect(403);
      await awa
        .post('/api/v1/blocages')
        .send({ libelle: 'X', projets: ['P002'] })
        .expect(403);
      await membre
        .post('/api/v1/blocages')
        .send({ libelle: 'X', projets: ['P001'] })
        .expect(403);
      const general = await coordinateur
        .post('/api/v1/blocages')
        .send({ libelle: 'Coupures réseau' })
        .expect(201);
      expect(general.body.transverse).toBe(true);
    });

    it('un responsable concerné marque le blocage résolu', async () => {
      const resolu = (
        await moussa.patch(`/api/v1/blocages/${blocage.id}`).send({ statut: 'RESOLU' }).expect(200)
      ).body as BlocageDetail;
      expect(resolu.dateResolution).not.toBeNull();
      const fiche = (await awa.get('/api/v1/projets/P001').expect(200)).body as ProjetDetail;
      expect(fiche.blocagesOuverts).toEqual([]);
    });

    it('le dernier projet d’un blocage ne se retire pas : on le résout ou le supprime', async () => {
      const seul = (
        await awa
          .post('/api/v1/blocages')
          .send({ libelle: 'Accès VPN', projets: ['P001'] })
          .expect(201)
      ).body as BlocageDetail;
      await awa.delete(`/api/v1/blocages/${seul.id}/projets/P001`).expect(422);
      const autre = (
        await moussa
          .post('/api/v1/blocages')
          .send({ libelle: 'Licence', projets: ['P002'] })
          .expect(201)
      ).body as BlocageDetail;
      await awa.delete(`/api/v1/blocages/${autre.id}`).expect(403);
      await awa.delete(`/api/v1/blocages/${seul.id}`).expect(204);
    });
  });

  describe('valeurs de la dernière réunion et graphique d’avancement', () => {
    it('la fiche montre les valeurs à la dernière réunion clôturée ; la courbe les reprend', async () => {
      const sans = (await awa.get('/api/v1/projets/P001').expect(200)).body as ProjetDetail;
      expect(sans.derniereReunion).toBeNull();
      expect(sans.depuisDerniereReunion).toBeNull();
      expect(sans.nouveau).toBe(false);

      const reunion = await prisma.reunion.create({
        data: { titre: 'Réunion de coordination', date: new Date(), animateurId: idCoordinateur },
      });
      await prisma.$queryRaw`SELECT cloturer_reunion(${reunion.id}::uuid)`;
      await awa
        .put('/api/v1/projets/P001/fiche')
        .send(ficheValide({ meteo: 'ROUGE', avancement: 99, faitMarquant: 'Mise en production' }))
        .expect(200);

      const fiche = (await awa.get('/api/v1/projets/P001').expect(200)).body as ProjetDetail;
      expect(fiche.derniereReunion).toMatchObject({
        reunionNumero: reunion.numero,
        avancement: 98,
        meteo: 'ROUGE',
      });
      expect(fiche.avancement).toBe(99);
      expect(fiche.ficheAJour).toBe(true);
      // Le mouvement depuis la réunion (80 → 98 % +18 dans la liste et l'en-tête)
      expect(fiche.depuisDerniereReunion).toMatchObject({ avancement: 98, meteo: 'ROUGE' });
      expect(fiche.nouveau).toBe(false);
      const liste = (await awa.get('/api/v1/projets?recherche=P001').expect(200))
        .body as Page<ProjetResume>;
      expect(liste.elements[0]?.depuisDerniereReunion?.avancement).toBe(98);

      const { courbe } = (await awa.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      expect(courbe.map((p) => [p.libelle, p.avancement])).toEqual([
        [`Réunion n° ${reunion.numero}`, 98],
        ['Aujourd’hui', 99],
      ]);
    });

    it('après la réunion, la fiche de P002 n’est plus à jour', async () => {
      const fiche = (await moussa.get('/api/v1/projets/P002').expect(200)).body as ProjetDetail;
      expect(fiche.ficheAJour).toBe(false);
    });
  });
});
