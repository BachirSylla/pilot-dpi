import type { NestExpressApplication } from '@nestjs/platform-express';
import type {
  ActionDetail,
  HistoriqueProjet,
  ProjetDetail,
  ResponsabilitesUtilisateur,
  UtilisateurResume,
} from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

/**
 * RG-13 : un membre désigné responsable devient RESPONSABLE.
 * RG-14 : transfert des actions ouvertes quand un responsable est remplacé ou retiré.
 * RG-15 : désactivation avec réaffectation ; principal désactivé = « responsable à désigner ».
 */
describe('Responsables : promotion, transfert d’actions, désactivation', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let coordinateur: TestAgent;
  let ids: Record<'coordinateur' | 'awa' | 'moussa' | 'khady' | 'ibou', string>;

  const dans = (jours: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + jours);
    return dateDuJour(d);
  };

  const creerProjet = async (nom: string, responsablePrincipalId: string, co: string[] = []) =>
    (
      await coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-06-30',
          responsablePrincipalId,
          coResponsableIds: co,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement: 40,
        })
        .expect(201)
    ).body as ProjetDetail;

  const creerAction = (projetId: string | null, responsableId: string, libelle: string) =>
    prisma.action.create({
      data: {
        libelle,
        responsableId,
        projetId,
        echeance: new Date(`${dans(10)}T00:00:00.000Z`),
      },
    });

  const role = async (id: string) =>
    (await prisma.utilisateur.findUniqueOrThrow({ where: { id } })).role;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
    const creer = async (
      prenom: string,
      nom: string,
      r: 'COORDINATEUR' | 'RESPONSABLE' | 'MEMBRE',
    ) =>
      (
        await creerUtilisateur(app, {
          prenom,
          nom,
          email: `${prenom.toLowerCase()}.${nom.toLowerCase()}@pilot-dpi.test`,
          role: r,
        })
      ).id;
    ids = {
      coordinateur: await creer('Mariama', 'Diouf', 'COORDINATEUR'),
      awa: await creer('Awa', 'Diallo', 'RESPONSABLE'),
      moussa: await creer('Moussa', 'Sarr', 'RESPONSABLE'),
      khady: await creer('Khady', 'Ndiaye', 'MEMBRE'),
      ibou: await creer('Ibou', 'Kane', 'MEMBRE'),
    };
    coordinateur = await connecter(app, 'mariama.diouf@pilot-dpi.test');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('RG-13', () => {
    it('un membre désigné co-responsable devient RESPONSABLE ; le rattachement est historisé', async () => {
      await creerProjet('Portail Alpha', ids.awa);
      expect(await role(ids.khady)).toBe('MEMBRE');
      const fiche = (
        await coordinateur
          .put('/api/v1/projets/P001/responsables')
          .send({ responsablePrincipalId: ids.awa, coResponsableIds: [ids.khady] })
          .expect(200)
      ).body as ProjetDetail;
      expect(fiche.responsables.map((r) => r.prenom)).toEqual(['Awa', 'Khady']);
      expect(await role(ids.khady)).toBe('RESPONSABLE');

      const historique = (await coordinateur.get('/api/v1/projets/P001/historique').expect(200))
        .body as HistoriqueProjet;
      expect(
        historique.evenements.some(
          (e) =>
            e.entite === 'projet_responsables' &&
            e.objet === 'Khady NDIAYE (co-responsable)' &&
            e.auteur?.prenom === 'Mariama',
        ),
      ).toBe(true);
      // La table utilisateurs n'est jamais historisée (empreinte du mot de passe)
      expect(await prisma.historique.count({ where: { entite: 'utilisateurs' } })).toBe(0);
    });

    it('un membre désigné principal à la création devient RESPONSABLE ; pas de rétrogradation', async () => {
      await creerProjet('Portail Beta', ids.ibou);
      expect(await role(ids.ibou)).toBe('RESPONSABLE');
      // Retiré de son unique projet, il reste responsable
      await coordinateur
        .put('/api/v1/projets/P002/responsables')
        .send({ responsablePrincipalId: ids.moussa })
        .expect(200);
      expect(await role(ids.ibou)).toBe('RESPONSABLE');
    });

    it('un responsable de projet ne peut pas redevenir membre', async () => {
      const reponse = await coordinateur
        .patch(`/api/v1/utilisateurs/${ids.khady}`)
        .send({ role: 'MEMBRE' })
        .expect(422);
      expect(reponse.body).toMatchObject({ regle: 'RG-13' });
      expect(await role(ids.khady)).toBe('RESPONSABLE');
    });

    it('promu, il met à jour la fiche de son projet', async () => {
      const khady = await connecter(app, 'khady.ndiaye@pilot-dpi.test');
      await khady.post('/api/v1/projets/P001/fiche/validation').expect(200);
    });
  });

  describe('RG-14', () => {
    it('remplacer le principal transfère les actions cochées, dans la même transaction', async () => {
      const projet = await creerProjet('Portail Gamma', ids.awa, [ids.moussa]);
      const id = (await prisma.projet.findUniqueOrThrow({ where: { code: projet.code } })).id;
      const a1 = await creerAction(id, ids.awa, 'Relancer le client');
      const a2 = await creerAction(id, ids.awa, 'Préparer la recette');
      await coordinateur
        .put(`/api/v1/projets/${projet.code}/responsables`)
        .send({
          responsablePrincipalId: ids.moussa,
          coResponsableIds: [],
          actionsATransferer: [a1.id],
        })
        .expect(200);
      const actions = await prisma.action.findMany({ where: { projetId: id } });
      expect(actions.find((a) => a.id === a1.id)?.responsableId).toBe(ids.moussa);
      // Non cochée : reste à Awa
      expect(actions.find((a) => a.id === a2.id)?.responsableId).toBe(ids.awa);
    });

    it('une action qui n’est pas à une personne retirée est refusée, rien n’est écrit', async () => {
      const projet = await creerProjet('Portail Delta', ids.awa, [ids.moussa]);
      const id = (await prisma.projet.findUniqueOrThrow({ where: { code: projet.code } })).id;
      const deAwa = await creerAction(id, ids.awa, 'Action d’Awa, qui reste principal');
      await coordinateur
        .put(`/api/v1/projets/${projet.code}/responsables`)
        .send({ responsablePrincipalId: ids.awa, actionsATransferer: [deAwa.id] })
        .expect(400);
      // La transaction est annulée : Moussa est toujours co-responsable
      const fiche = (await coordinateur.get(`/api/v1/projets/${projet.code}`).expect(200))
        .body as ProjetDetail;
      expect(fiche.responsables.map((r) => r.prenom)).toEqual(['Awa', 'Moussa']);
    });
  });

  describe('RG-15', () => {
    let codeA: string;
    let codeB: string;
    let actionA: string;
    let actionSansProjet: string;
    let fatou: string;

    beforeAll(async () => {
      const compte = await creerUtilisateur(app, {
        prenom: 'Fatou',
        nom: 'Ndoye',
        email: 'fatou.ndoye@pilot-dpi.test',
        role: 'RESPONSABLE',
      });
      codeA = (await creerProjet('Projet de Fatou', compte.id)).code;
      codeB = (await creerProjet('Projet partagé', ids.moussa, [compte.id])).code;
      const projetA = await prisma.projet.findUniqueOrThrow({ where: { code: codeA } });
      actionA = (await creerAction(projetA.id, compte.id, 'Livrer la maquette')).id;
      actionSansProjet = (await creerAction(null, compte.id, 'Former l’équipe')).id;
      fatou = compte.id;
    });

    it('liste ses projets (principal ou co) et ses actions ouvertes', async () => {
      const r = (
        await coordinateur.get(`/api/v1/utilisateurs/${fatou}/responsabilites`).expect(200)
      ).body as ResponsabilitesUtilisateur;
      expect(r.projets.map((p) => [p.code, p.principal])).toEqual([
        [codeA, true],
        [codeB, false],
      ]);
      expect(r.actions.map((a) => a.libelle).sort()).toEqual([
        'Former l’équipe',
        'Livrer la maquette',
      ]);
    });

    it('réservé au coordinateur', async () => {
      const moussa = await connecter(app, 'moussa.sarr@pilot-dpi.test');
      await moussa.get(`/api/v1/utilisateurs/${fatou}/responsabilites`).expect(403);
      await moussa.post(`/api/v1/utilisateurs/${fatou}/desactivation`).send({}).expect(403);
    });

    it('désactive en réaffectant ce qui est choisi ; le reste garde son nom', async () => {
      await coordinateur
        .post(`/api/v1/utilisateurs/${fatou}/desactivation`)
        .send({
          projets: [{ code: codeB, remplacantId: ids.khady }],
          actions: [{ id: actionSansProjet, responsableId: ids.moussa }],
        })
        .expect(204);

      const utilisateurs = (await coordinateur.get('/api/v1/utilisateurs').expect(200))
        .body as UtilisateurResume[];
      expect(utilisateurs.find((u) => u.id === fatou)?.actif).toBe(false);

      // Projet B : Khady remplace Fatou comme co-responsable
      const b = (await coordinateur.get(`/api/v1/projets/${codeB}`).expect(200))
        .body as ProjetDetail;
      expect(b.responsables.map((r) => [r.prenom, r.principal])).toEqual([
        ['Moussa', true],
        ['Khady', false],
      ]);
      expect(b.anomalies).not.toContain('RESPONSABLE_A_DESIGNER');

      // Projet A non réaffecté : principal désactivé → responsable à désigner
      const a = (await coordinateur.get(`/api/v1/projets/${codeA}`).expect(200))
        .body as ProjetDetail;
      expect(a.responsables[0]).toMatchObject({ prenom: 'Fatou', actif: false });
      expect(a.anomalies).toContain('RESPONSABLE_A_DESIGNER');
      const aCompleter = await coordinateur.get('/api/v1/projets?aCompleter=true').expect(200);
      expect(JSON.stringify(aCompleter.body)).toContain(codeA);

      const actions = (await coordinateur.get('/api/v1/actions?statut=ouvertes').expect(200))
        .body as ActionDetail[];
      expect(actions.find((x) => x.id === actionSansProjet)?.responsable.prenom).toBe('Moussa');
      expect(actions.find((x) => x.id === actionA)?.responsable.prenom).toBe('Fatou');
    });

    it('désigner un nouveau principal fait disparaître l’anomalie', async () => {
      const a = (
        await coordinateur
          .put(`/api/v1/projets/${codeA}/responsables`)
          .send({ responsablePrincipalId: ids.awa, actionsATransferer: [actionA] })
          .expect(200)
      ).body as ProjetDetail;
      expect(a.anomalies).not.toContain('RESPONSABLE_A_DESIGNER');
      const action = await prisma.action.findUniqueOrThrow({ where: { id: actionA } });
      expect(action.responsableId).toBe(ids.awa);
    });

    it('le coordinateur ne peut pas se désactiver lui-même', async () => {
      await coordinateur
        .post(`/api/v1/utilisateurs/${ids.coordinateur}/desactivation`)
        .send({})
        .expect(422);
    });
  });
});
