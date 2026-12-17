import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TableauDeBord } from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import { AlertesService } from '../src/modules/alertes/alertes.service.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const decaler = (jours: number) => dateDuJour(new Date(Date.now() + jours * 86_400_000));

/** Tableau de bord (F6) : chiffres clés, « À regarder en premier », charge, tendance. */
describe('Tableau de bord', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let coordinateur: TestAgent;
  let awa: TestAgent;
  let idAwa: string;
  let idMoussa: string;

  const lire = async (agent: TestAgent) =>
    (await agent.get('/api/v1/tableau-de-bord').expect(200)).body as TableauDeBord;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
    const mariama = await creerUtilisateur(app, {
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
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');

    const creer = (nom: string, responsable: string, extra: Record<string, unknown> = {}) =>
      coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-06-30',
          responsablePrincipalId: responsable,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement: 40,
          budgetPrevu: 10_000_000,
          ...extra,
        })
        .then((r) => {
          if (r.status !== 201) throw new Error(`${nom} : ${JSON.stringify(r.body)}`);
        });
    await creer('SIGNA Banque', idAwa); // P001
    await creer('Portail Emploi', idAwa, { avancement: 60 }); // P002
    await creer('Orbis', idMoussa, { statut: 'SUSPENDU', meteo: undefined }); // P003
    await creer('Textes Juridiques', idMoussa, { statut: 'TERMINE', avancement: 100 }); // P004

    // Trois projets existaient à la dernière réunion (photo) ; P004 est nouveau
    await prisma.projet.updateMany({
      where: { code: { in: ['P001', 'P002', 'P003'] } },
      data: { createdAt: new Date(`${decaler(-30)}T10:00:00.000Z`) },
    });
    // Une réunion clôturée : photo de P001 au vert à 50 %, P002 à 60 %
    const projets = await prisma.projet.findMany();
    const id = (code: string) => projets.find((p) => p.code === code)!.id;
    const reunion = await prisma.reunion.create({
      data: {
        titre: 'Réunion de coordination DPI',
        date: new Date(`${decaler(-14)}T10:00:00.000Z`),
        statut: 'CLOTUREE',
        animateurId: mariama.id,
        clotureeAt: new Date(`${decaler(-14)}T12:00:00.000Z`),
      },
    });
    await prisma.snapshotProjet.createMany({
      data: [
        {
          reunionId: reunion.id,
          projetId: id('P001'),
          statut: 'EN_COURS',
          priorite: 'MOYENNE',
          meteo: 'VERT',
          avancement: 50,
        },
        {
          reunionId: reunion.id,
          projetId: id('P002'),
          statut: 'EN_COURS',
          priorite: 'MOYENNE',
          meteo: 'VERT',
          avancement: 60,
        },
        {
          reunionId: reunion.id,
          projetId: id('P003'),
          statut: 'SUSPENDU',
          priorite: 'MOYENNE',
          avancement: 40,
        },
      ],
    });
    // P001 passe au rouge (avec son action), recule à 40 % ; P002 dépasse sa fin prévue
    await awa
      .put('/api/v1/projets/P001/fiche')
      .send({
        statut: 'EN_COURS',
        meteo: 'ROUGE',
        avancement: 40,
        faitMarquant: 'Serveur non livré',
        dateDebut: '2026-01-05',
        dateFinPrevue: '2027-06-30',
        nouvelleAction: {
          libelle: 'Relancer le fournisseur',
          responsableId: idAwa,
          echeance: decaler(5),
        },
      })
      .expect(200);
    await prisma.projet.update({
      where: { code: 'P002' },
      data: { dateFinPrevue: new Date(`${decaler(-3)}T00:00:00.000Z`) },
    });
    // Une action de Moussa en retard de 2 jours
    await prisma.action.create({
      data: {
        libelle: 'Envoyer le devis',
        responsableId: idMoussa,
        echeance: new Date(`${decaler(-2)}T00:00:00.000Z`),
        projetId: id('P003'),
      },
    });
    await coordinateur
      .post('/api/v1/reunions')
      .send({ date: `${decaler(3)}T10:00:00.000Z`, lieu: 'Salle DPI' })
      .expect(201);
    await app.get(AlertesService).recalculer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('chiffres clés : projets actifs, météo, alertes, actions en retard', async () => {
    const t = await lire(coordinateur);
    expect(t.projets).toMatchObject({
      total: 4,
      actifs: 2,
      nouveaux: 1,
      meteo: { VERT: 1, ORANGE: 0, ROUGE: 1, SANS: 0 },
      avancementMoyen: 50,
    });
    expect(t.derniereReunion).toMatchObject({ numero: 1 });
    expect(t.alertes).toEqual({ actives: 2, critiques: 1 });
    expect(t.actions).toEqual({ ouvertes: 2, enRetard: 1 });
  });

  it('prochaine réunion : fiches à jour et retardataires', async () => {
    const { prochaineReunion } = await lire(coordinateur);
    // Seule la fiche de P001 a été validée depuis la clôture (P004 terminé ne compte pas)
    expect(prochaineReunion).toMatchObject({
      numero: 2,
      lieu: 'Salle DPI',
      fichesAJour: 1,
      fichesAttendues: 3,
      retardataires: [
        { prenom: 'Awa', fiches: 1 },
        { prenom: 'Moussa', fiches: 1 },
      ],
    });
  });

  it('« À regarder en premier » : le rouge d’abord, puis le critique, avec leurs raisons', async () => {
    const { aRegarder } = await lire(coordinateur);
    // RG-28 : le rouge d'abord (passé au rouge), puis l'alerte critique, puis les actions
    expect(aRegarder.map((e) => [e.genre, e.code, e.niveau])).toEqual([
      ['PROJET', 'P001', 'ATTENTION'],
      ['PROJET', 'P002', 'CRITIQUE'],
      ['ACTION', 'P003', 'ATTENTION'],
    ]);
    expect(aRegarder[0]!.raisons).toEqual([
      'Passé au rouge',
      'Recul d’avancement : 50\u202f% → 40\u202f%',
    ]);
    expect(aRegarder[1]!.raisons).toEqual([
      'Fin prévue dépassée de 3 j, mais au vert : date ou météo à mettre à jour',
    ]);
    expect(aRegarder[2]).toMatchObject({
      titre: 'Envoyer le devis',
      raisons: ['Action · Moussa SARR · en retard de 2 j'],
      lien: '/mes-actions?vue=toutes',
    });
  });

  it('charge par personne et tendance', async () => {
    const t = await lire(coordinateur);
    expect(t.charge).toMatchObject([
      { prenom: 'Awa', projets: 2, actionsOuvertes: 1, actionsEnRetard: 0 },
      { prenom: 'Moussa', projets: 1, actionsOuvertes: 1, actionsEnRetard: 1 },
    ]);
    expect(t.tendance.map((p) => [p.numero, p.avancementMoyen])).toEqual([
      [1, 55],
      [null, 50],
    ]);
  });

  it('RG-12 : le budget n’apparaît que pour le coordinateur ; « mes projets » pour chacun', async () => {
    expect((await lire(coordinateur)).budget).toEqual({ prevu: 20_000_000, consomme: 0 });
    const t = await lire(awa);
    expect(t).not.toHaveProperty('budget');
    expect(t.moi).toMatchObject({
      projets: [
        { code: 'P001', ficheAJour: true },
        { code: 'P002', ficheAJour: false },
      ],
      actionsOuvertes: 1,
      actionsEnRetard: 0,
    });
    expect(t.aRegarder.at(-1)!.lien).toBe('/projets/P003');
  });

  it('« Relancer les retardataires » : un rappel par personne, une fois par jour, coordinateur seul', async () => {
    await awa.post('/api/v1/reunions/2/relance-fiches').expect(403);
    expect((await coordinateur.post('/api/v1/reunions/2/relance-fiches').expect(200)).body).toEqual(
      { personnes: 2 },
    );
    expect((await coordinateur.post('/api/v1/reunions/2/relance-fiches').expect(200)).body).toEqual(
      { personnes: 0 },
    );
    expect(
      await prisma.notification.count({
        where: { type: 'RAPPEL_MISE_A_JOUR', entiteType: 'relance-fiches' },
      }),
    ).toBe(2);
    await coordinateur.post('/api/v1/reunions/1/relance-fiches').expect(409);
  });
});
