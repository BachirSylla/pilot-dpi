import type { NestExpressApplication } from '@nestjs/platform-express';
import type { CompteRenduDetail, FileNotifications, NotificationResume } from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { GENERATEUR_PDF } from '../src/commun/fichiers/fichiers.module.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import {
  type AdaptateurCanal,
  CANAUX_NOTIFICATION,
  type NotificationAEnvoyer,
} from '../src/modules/notifications/canaux.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { PlanificationNotificationsService } from '../src/modules/notifications/planification.service.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const decaler = (jours: number) => dateDuJour(new Date(Date.now() + jours * 86_400_000));
const aujourdhui = decaler(0);

/** Canal simulé : garde les messages « envoyés », ou échoue sur demande. */
class CanalSimule implements AdaptateurCanal {
  readonly canal = 'EMAIL' as const;
  envoyes: NotificationAEnvoyer[] = [];
  echouer = false;
  async envoyer(n: NotificationAEnvoyer): Promise<void> {
    if (this.echouer) throw new Error('Serveur SMTP injoignable');
    this.envoyes.push(n);
  }
}

/**
 * Étape 4 : invitations, compte rendu à la clôture, relecture, diffusion avec le PDF
 * joint, versions, file d'envoi avec ses tentatives, rappels J-2 et relances.
 */
describe('Compte rendu et notifications', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  let planification: PlanificationNotificationsService;
  const canal = new CanalSimule();
  let coordinateur: TestAgent;
  let awa: TestAgent;
  let membre: TestAgent;
  let idAwa: string;
  let idMoussa: string;

  const compter = (type: string, extra: Record<string, unknown> = {}) =>
    prisma.notification.count({ where: { type: type as never, ...extra } });

  const compteRendu = async (numero: number, agent = coordinateur, attendu = 200) =>
    (await agent.get(`/api/v1/reunions/${numero}/compte-rendu`).expect(attendu))
      .body as CompteRenduDetail;

  /** Le brouillon est construit par un écouteur asynchrone de `reunion.cloturee`. */
  async function attendreBrouillon(): Promise<void> {
    for (let i = 0; i < 50; i++) {
      if (await prisma.compteRendu.count()) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('Brouillon non généré');
  }

  beforeAll(async () => {
    app = await creerApplication((c) =>
      c
        .overrideProvider(CANAUX_NOTIFICATION)
        .useValue([canal])
        .overrideProvider(GENERATEUR_PDF)
        .useValue({ depuisHtml: async (html: string) => Buffer.from(`%PDF-1.7 ${html.length}`) }),
    );
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);
    planification = app.get(PlanificationNotificationsService);
    await viderBase(prisma);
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
    await creerUtilisateur(app, {
      prenom: 'Khady',
      nom: 'Ndiaye',
      email: 'khady.ndiaye@pilot-dpi.test',
      role: 'MEMBRE',
    });
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');
    membre = await connecter(app, 'khady.ndiaye@pilot-dpi.test');

    for (const [nom, responsable] of [
      ['SIGNA Banque', idAwa],
      ['Portail Emploi', idMoussa],
    ] as const) {
      await coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-03-15',
          responsablePrincipalId: responsable,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement: 40,
        })
        .expect(201);
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('invitations', () => {
    it('à la planification, chaque utilisateur actif reçoit une invitation', async () => {
      await coordinateur
        .post('/api/v1/reunions')
        .send({ date: '2026-12-18T10:00:00.000Z', lieu: 'Salle Dakar' })
        .expect(201);
      // L'écouteur est asynchrone : on laisse la file se remplir
      await new Promise((r) => setTimeout(r, 300));
      expect(await compter('INVITATION_REUNION')).toBe(4);
    });

    it('un changement de date renvoie une invitation « déplacée »', async () => {
      await coordinateur
        .patch('/api/v1/reunions/1')
        .send({ date: '2026-12-19T10:00:00.000Z' })
        .expect(200);
      await new Promise((r) => setTimeout(r, 300));
      expect(
        await compter('INVITATION_REUNION', { sujet: { startsWith: 'Réunion n° 1 déplacée' } }),
      ).toBe(4);
      // Changer le lieu seulement ne renvoie rien
      await coordinateur.patch('/api/v1/reunions/1').send({ lieu: 'Salle Thiès' }).expect(200);
      await new Promise((r) => setTimeout(r, 300));
      expect(await compter('INVITATION_REUNION')).toBe(8);
    });
  });

  describe('compte rendu', () => {
    it('à la clôture, le brouillon est généré à partir de la séance', async () => {
      await coordinateur.post('/api/v1/reunions/1/ouverture').expect(200);
      await coordinateur
        .patch('/api/v1/reunions/1/projets/P001')
        .send({ pointsAbordes: 'Recette validée.', traite: true })
        .expect(204);
      await coordinateur
        .post('/api/v1/reunions/1/decisions')
        .send({ libelle: 'Mise en production autorisée', projet: 'P001' })
        .expect(201);
      await coordinateur
        .post('/api/v1/reunions/1/actions')
        .send({
          libelle: 'Préparer la bascule',
          responsableId: idAwa,
          echeance: decaler(1),
          projet: 'P001',
        })
        .expect(201);
      await coordinateur.post('/api/v1/reunions/1/cloture').expect(200);
      await attendreBrouillon();

      const cr = await compteRendu(1);
      expect(cr).toMatchObject({ statut: 'BROUILLON', version: 1, nbDestinataires: 4 });
      expect(cr.contenu.projets.map((p) => p.code)).toEqual(['P001', 'P002']);
      expect(cr.contenu.projets[0]).toMatchObject({
        pointsAbordes: 'Recette validée.',
        decisions: ['Mise en production autorisée'],
      });
      expect(cr.contenu.nouvellesActions).toHaveLength(1);
    });

    it('le brouillon n’est visible que du coordinateur ; il se lit en HTML et en PDF', async () => {
      await compteRendu(1, membre, 404);
      const apercu = await coordinateur.get('/api/v1/reunions/1/compte-rendu/apercu').expect(200);
      expect(apercu.headers['content-type']).toContain('text/html');
      expect(apercu.text).toContain('Brouillon');
      const pdf = await coordinateur.get('/api/v1/reunions/1/compte-rendu/pdf').expect(200);
      expect(pdf.headers['content-type']).toBe('application/pdf');
      expect(pdf.headers['content-disposition']).toContain('compte-rendu-reunion-1.pdf');
    });

    it('le coordinateur corrige le brouillon ; l’en-tête de la réunion ne change pas', async () => {
      const cr = await compteRendu(1);
      const contenu = {
        ...cr.contenu,
        introduction: 'Bonne séance, merci à tous.',
        reunion: { ...cr.contenu.reunion, numero: 99 },
      };
      await awa.put('/api/v1/reunions/1/compte-rendu').send({ contenu }).expect(403);
      const corrige = (
        await coordinateur.put('/api/v1/reunions/1/compte-rendu').send({ contenu }).expect(200)
      ).body as CompteRenduDetail;
      expect(corrige).toMatchObject({ statut: 'BROUILLON', version: 1 });
      expect(corrige.contenu.introduction).toBe('Bonne séance, merci à tous.');
      expect(corrige.contenu.reunion.numero).toBe(1);
    });

    it('« Envoyer » : diffusé, un e-mail par participant avec le PDF joint', async () => {
      const cr = (await coordinateur.post('/api/v1/reunions/1/compte-rendu/diffusion').expect(201))
        .body as CompteRenduDetail;
      expect(cr).toMatchObject({ statut: 'DIFFUSE', version: 1, modifieDepuisDiffusion: false });
      expect(await compter('COMPTE_RENDU')).toBe(4);

      canal.envoyes = [];
      expect(await notifications.traiterFile()).toBe(12); // 8 invitations + 4 comptes rendus
      const envois = canal.envoyes.filter((n) => n.sujet.startsWith('Compte rendu'));
      expect(envois).toHaveLength(4);
      expect(envois[0]!.piecesJointes).toEqual([
        expect.objectContaining({ nom: 'compte-rendu-reunion-1.pdf', type: 'application/pdf' }),
      ]);
      expect(envois[0]!.contenu).toContain('http://localhost:5173/reunions/1/compte-rendu');
      expect(await compter('COMPTE_RENDU', { statut: 'ENVOYEE' })).toBe(4);
    });

    it('diffusé, il est lisible par tous ; la même version ne se renvoie pas', async () => {
      expect((await compteRendu(1, membre)).statut).toBe('DIFFUSE');
      await coordinateur.post('/api/v1/reunions/1/compte-rendu/diffusion').expect(409);
    });

    it('une correction après diffusion crée la version 2, envoyée au prochain clic', async () => {
      const cr = await compteRendu(1);
      const v2 = (
        await coordinateur
          .put('/api/v1/reunions/1/compte-rendu')
          .send({ contenu: { ...cr.contenu, introduction: 'Correction : date de bascule.' } })
          .expect(200)
      ).body as CompteRenduDetail;
      expect(v2).toMatchObject({ version: 2, modifieDepuisDiffusion: true });

      await coordinateur.post('/api/v1/reunions/1/compte-rendu/diffusion').expect(201);
      canal.envoyes = [];
      await notifications.traiterFile();
      expect(canal.envoyes).toHaveLength(4);
      expect(canal.envoyes[0]!.sujet).toContain('version 2');
      expect(canal.envoyes[0]!.piecesJointes[0]!.nom).toBe('compte-rendu-reunion-1-v2.pdf');
    });
  });

  describe('file d’envoi', () => {
    let id: string;

    it('3 tentatives au plus, espacées de 5 puis 30 minutes, puis ECHEC', async () => {
      canal.echouer = true;
      await notifications.planifier([
        { destinataireId: idAwa, type: 'ALERTE', sujet: 'Test', contenu: '<p>Test</p>' },
      ]);
      const relire = () => prisma.notification.findFirstOrThrow({ where: { type: 'ALERTE' } });
      const avancer = async () =>
        prisma.notification.updateMany({
          where: { type: 'ALERTE' },
          data: { planifieeAt: new Date(Date.now() - 1000) },
        });

      await notifications.traiterFile();
      let n = await relire();
      id = n.id;
      expect(n).toMatchObject({
        statut: 'EN_ATTENTE',
        tentatives: 1,
        erreur: 'Serveur SMTP injoignable',
      });
      expect(n.planifieeAt.getTime() - Date.now()).toBeGreaterThan(4 * 60_000);

      await avancer();
      await notifications.traiterFile();
      n = await relire();
      expect(n).toMatchObject({ statut: 'EN_ATTENTE', tentatives: 2 });
      expect(n.planifieeAt.getTime() - Date.now()).toBeGreaterThan(29 * 60_000);

      await avancer();
      await notifications.traiterFile();
      expect(await relire()).toMatchObject({ statut: 'ECHEC', tentatives: 3 });
    });

    it('l’administration liste les échecs ; « Réessayer » remet en file', async () => {
      await awa.get('/api/v1/notifications').expect(403);
      const file = (await coordinateur.get('/api/v1/notifications?statut=ECHEC').expect(200))
        .body as FileNotifications;
      expect(file.compteurs.ECHEC).toBe(1);
      expect(file.notifications.map((n) => n.id)).toEqual([id]);

      const remise = (await coordinateur.post(`/api/v1/notifications/${id}/reessai`).expect(201))
        .body as NotificationResume;
      expect(remise).toMatchObject({ statut: 'EN_ATTENTE', tentatives: 0 });
      await coordinateur.post(`/api/v1/notifications/${id}/reessai`).expect(409);

      canal.echouer = false;
      await notifications.traiterFile();
      expect((await prisma.notification.findUniqueOrThrow({ where: { id } })).statut).toBe(
        'ENVOYEE',
      );
    });
  });

  describe('tâches du matin', () => {
    it('rappel J-2 : un seul e-mail par responsable dont une fiche n’est pas à jour', async () => {
      await coordinateur
        .post('/api/v1/reunions')
        .send({ date: `${decaler(2)}T10:00:00.000Z` })
        .expect(201);
      // Awa met sa fiche à jour : elle n'est plus relancée
      await awa.post('/api/v1/projets/P001/fiche/validation').expect(200);

      expect(await planification.planifierRappels(aujourdhui)).toBe(1);
      const rappel = await prisma.notification.findFirstOrThrow({
        where: { type: 'RAPPEL_MISE_A_JOUR' },
      });
      expect(rappel.destinataireId).toBe(idMoussa);
      expect(rappel.sujet).toMatch(/^1 fiche à mettre à jour/);
      // La tâche relancée le même jour ne renvoie rien ; la veille, rien n'est dû
      expect(await planification.planifierRappels(aujourdhui)).toBe(0);
      expect(await planification.planifierRappels(decaler(1))).toBe(0);
    });

    it('relance : l’action à échéance demain part une fois par jour', async () => {
      expect(await planification.planifierRelances(aujourdhui)).toBe(1);
      const relance = await prisma.notification.findFirstOrThrow({
        where: { type: 'RELANCE_ACTION' },
      });
      expect(relance).toMatchObject({ destinataireId: idAwa, entiteId: aujourdhui });
      expect(await planification.planifierRelances(aujourdhui)).toBe(0);
    });
  });
});
