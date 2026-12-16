import type { NestExpressApplication } from '@nestjs/platform-express';
import type {
  ActionDetail,
  AlerteResume,
  BilanCalculAlertes,
  ListeAlertes,
  ProjetDetail,
  TypeAlerte,
} from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { dateDuJour } from '../src/commun/temps/horloge.js';
import {
  CANAUX_NOTIFICATION,
  type AdaptateurCanal,
  type NotificationAEnvoyer,
} from '../src/modules/notifications/canaux.js';
import { PlanificationNotificationsService } from '../src/modules/notifications/planification.service.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const decaler = (jours: number) => dateDuJour(new Date(Date.now() + jours * 86_400_000));
const jourDate = (jours: number) => new Date(`${decaler(jours)}T00:00:00.000Z`);

class CanalSimule implements AdaptateurCanal {
  readonly canal = 'EMAIL' as const;
  envoyes: NotificationAEnvoyer[] = [];
  async envoyer(n: NotificationAEnvoyer): Promise<void> {
    this.envoyes.push(n);
  }
}

/**
 * Étape 5 — « Terminé quand » : chaque type d'alerte est déclenché par un test, puis
 * résolu automatiquement quand sa condition disparaît (docs/04-regles-metier.md §4).
 */
describe('Alertes', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let coordinateur: TestAgent;
  let awa: TestAgent;
  let membre: TestAgent;
  let idAwa: string;

  const recalculer = async () =>
    (await coordinateur.post('/api/v1/alertes/recalcul').expect(200)).body as BilanCalculAlertes;

  const alertes = async (filtres = '') =>
    (await coordinateur.get(`/api/v1/alertes${filtres}`).expect(200)).body as ListeAlertes;

  const activesDe = async (type: TypeAlerte) =>
    (await alertes(`?type=${type}`)).alertes.filter((a) => a.statut === 'ACTIVE');

  const resolue = (type: TypeAlerte, cle?: string) =>
    prisma.alerte.findFirstOrThrow({
      where: { type, statut: 'RESOLUE', ...(cle ? { cle } : {}) },
      orderBy: { resolueAt: 'desc' },
    });

  const fiche = (surcharge: Record<string, unknown> = {}) => ({
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 40,
    faitMarquant: 'Développement en cours',
    dateDebut: '2026-01-05',
    dateFinPrevue: '2027-06-30',
    ...surcharge,
  });

  const creerProjet = async (nom: string) =>
    (
      await coordinateur
        .post('/api/v1/projets')
        .send({
          nom,
          dateDebut: '2026-01-05',
          dateFinPrevue: '2027-06-30',
          responsablePrincipalId: idAwa,
          statut: 'EN_COURS',
          meteo: 'VERT',
          avancement: 40,
        })
        .expect(201)
    ).body as ProjetDetail;

  beforeAll(async () => {
    app = await creerApplication((c) =>
      c.overrideProvider(CANAUX_NOTIFICATION).useValue([new CanalSimule()]),
    );
    prisma = app.get(PrismaService);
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
    await creerUtilisateur(app, {
      prenom: 'Khady',
      nom: 'Ndiaye',
      email: 'khady.ndiaye@pilot-dpi.test',
      role: 'MEMBRE',
    });
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');
    membre = await connecter(app, 'khady.ndiaye@pilot-dpi.test');
    for (const nom of ['SIGNA Banque', 'Portail Emploi', 'Orbis', 'Textes Juridiques']) {
      await creerProjet(nom);
    }
    // Fiches validées : pas d'alerte « fiche pas à jour » parasite
    for (const code of ['P001', 'P002', 'P003', 'P004']) {
      await awa.post(`/api/v1/projets/${code}/fiche/validation`).expect(200);
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('au départ, aucun projet n’est en alerte', async () => {
    expect(await recalculer()).toMatchObject({ creees: 0, actives: 0 });
  });

  it('FICHE_NON_A_JOUR : réunion dans 2 jours, fiche pas à jour ; résolue à la validation', async () => {
    await coordinateur
      .post('/api/v1/reunions')
      .send({ date: `${decaler(2)}T10:00:00.000Z`, lieu: 'Salle DPI' })
      .expect(201);
    await prisma.projet.update({ where: { code: 'P001' }, data: { derniereMiseAJour: null } });
    await recalculer();
    const [alerte] = await activesDe('FICHE_NON_A_JOUR');
    expect(alerte).toMatchObject({ niveau: 'ATTENTION', projet: { code: 'P001' } });
    expect(alerte!.message).toContain('réunion n° 1');

    await awa.post('/api/v1/projets/P001/fiche/validation').expect(200);
    await recalculer();
    expect(await activesDe('FICHE_NON_A_JOUR')).toHaveLength(0);
    expect((await resolue('FICHE_NON_A_JOUR')).resolueAt).not.toBeNull();
  });

  it('DATE_DEPASSEE : critique ; résolue quand la fin prévue est replanifiée', async () => {
    await prisma.projet.update({
      where: { code: 'P002' },
      data: { dateFinPrevue: jourDate(-1) },
    });
    await recalculer();
    expect(await activesDe('DATE_DEPASSEE')).toMatchObject([
      { niveau: 'CRITIQUE', projet: { code: 'P002' } },
    ]);
    await awa
      .put('/api/v1/projets/P002/fiche')
      .send(fiche({ dateFinPrevue: '2027-09-30' }))
      .expect(200);
    await recalculer();
    expect(await activesDe('DATE_DEPASSEE')).toHaveLength(0);
    await resolue('DATE_DEPASSEE');
  });

  it('JALON_EN_RETARD : jalon passé ; résolu quand il est atteint', async () => {
    const jalon = (
      await awa
        .post('/api/v1/projets/P003/jalons')
        .send({ libelle: 'Recette', dateFinPrevue: '2027-02-15' })
        .expect(201)
    ).body as { id: string };
    await prisma.jalon.update({ where: { id: jalon.id }, data: { dateFinPrevue: jourDate(-3) } });
    await recalculer();
    const [alerte] = await activesDe('JALON_EN_RETARD');
    expect(alerte).toMatchObject({ niveau: 'ATTENTION', projet: { code: 'P003' } });
    expect(alerte!.message).toContain('Recette');

    await awa.patch(`/api/v1/jalons/${jalon.id}`).send({ statut: 'ATTEINT' }).expect(200);
    await recalculer();
    expect(await activesDe('JALON_EN_RETARD')).toHaveLength(0);
    await resolue('JALON_EN_RETARD', `JALON_EN_RETARD:${jalon.id}`);
  });

  let action: ActionDetail;

  it('ACTION_EN_RETARD : attention, critique après 7 jours, résolue quand elle est faite', async () => {
    const projet = (
      await awa
        .put('/api/v1/projets/P004/fiche')
        .send(
          fiche({
            meteo: 'ROUGE',
            faitMarquant: 'Serveur non livré',
            nouvelleAction: {
              libelle: 'Relancer le fournisseur',
              responsableId: idAwa,
              echeance: decaler(10),
            },
          }),
        )
        .expect(200)
    ).body as ProjetDetail;
    action = (await awa.get('/api/v1/actions?responsable=moi').expect(200)).body.find(
      (a: ActionDetail) => a.projet?.code === projet.code,
    );
    await prisma.action.update({ where: { id: action.id }, data: { echeance: jourDate(-3) } });
    await recalculer();
    expect(await activesDe('ACTION_EN_RETARD')).toMatchObject([
      { niveau: 'ATTENTION', action: { id: action.id, responsable: 'Awa DIALLO' } },
    ]);

    // Le retard s'aggrave : même alerte, niveau relevé, entrée dans le récapitulatif
    await prisma.action.update({ where: { id: action.id }, data: { echeance: jourDate(-8) } });
    expect(await recalculer()).toMatchObject({ creees: 0, modifiees: 1 });
    const [critique] = await activesDe('ACTION_EN_RETARD');
    expect(critique).toMatchObject({ niveau: 'CRITIQUE' });
    expect(critique!.critiqueAt).not.toBeNull();
    expect(await prisma.alerte.count({ where: { type: 'ACTION_EN_RETARD' } })).toBe(1);
  });

  it('METEO_SANS_ACTION : l’action rouge est faite, il n’en reste aucune ; résolue au retour au vert', async () => {
    await awa.patch(`/api/v1/actions/${action.id}`).send({ statut: 'FAITE' }).expect(200);
    await recalculer();
    expect(await activesDe('ACTION_EN_RETARD')).toHaveLength(0);
    await resolue('ACTION_EN_RETARD');
    expect(await activesDe('METEO_SANS_ACTION')).toMatchObject([
      { niveau: 'CRITIQUE', projet: { code: 'P004' } },
    ]);

    await awa.put('/api/v1/projets/P004/fiche').send(fiche()).expect(200);
    await recalculer();
    expect(await activesDe('METEO_SANS_ACTION')).toHaveLength(0);
    await resolue('METEO_SANS_ACTION');
  });

  describe('alertes tirées des réunions clôturées', () => {
    beforeAll(async () => {
      // Deux réunions clôturées : P001 à 40 % les deux fois (stagne), P003 à 95 puis 98 %
      const animateur = await prisma.utilisateur.findFirstOrThrow({
        where: { role: 'COORDINATEUR' },
      });
      const projets = await prisma.projet.findMany({ where: { code: { in: ['P001', 'P003'] } } });
      const id = (code: string) => projets.find((p) => p.code === code)!.id;
      for (const [numero, jours, avancementP003] of [
        [10, -45, 95],
        [11, -14, 98],
      ] as const) {
        const reunion = await prisma.reunion.create({
          data: {
            numero,
            titre: 'Réunion de coordination DPI',
            date: new Date(`${decaler(jours)}T10:00:00.000Z`),
            statut: 'CLOTUREE',
            animateurId: animateur.id,
            clotureeAt: new Date(`${decaler(jours)}T12:00:00.000Z`),
          },
        });
        await prisma.snapshotProjet.createMany({
          data: [
            {
              reunionId: reunion.id,
              projetId: id('P001'),
              statut: 'EN_COURS',
              priorite: 'MOYENNE',
              avancement: 40,
              capturedAt: new Date(`${decaler(jours)}T12:00:00.000Z`),
            },
            {
              reunionId: reunion.id,
              projetId: id('P003'),
              statut: 'EN_COURS',
              priorite: 'MOYENNE',
              avancement: avancementP003,
              capturedAt: new Date(`${decaler(jours)}T12:00:00.000Z`),
            },
          ],
        });
      }
      await prisma.projet.update({ where: { code: 'P003' }, data: { avancement: 98 } });
    });

    it('PROJET_STAGNANT : avancement identique sur 2 réunions ; résolu quand il bouge', async () => {
      await recalculer();
      expect(await activesDe('PROJET_STAGNANT')).toMatchObject([{ projet: { code: 'P001' } }]);
      await awa
        .put('/api/v1/projets/P001/fiche')
        .send(fiche({ avancement: 45 }))
        .expect(200);
      await recalculer();
      expect(await activesDe('PROJET_STAGNANT')).toHaveLength(0);
      await resolue('PROJET_STAGNANT');
    });

    it('BLOQUE_EN_FIN : au-dessus de 90 % depuis 45 jours ; résolu quand il est terminé', async () => {
      const [alerte] = await activesDe('BLOQUE_EN_FIN');
      expect(alerte).toMatchObject({ niveau: 'ATTENTION', projet: { code: 'P003' } });
      await awa
        .put('/api/v1/projets/P003/fiche')
        .send(fiche({ statut: 'TERMINE', avancement: 100 }))
        .expect(200);
      await recalculer();
      expect(await activesDe('BLOQUE_EN_FIN')).toHaveLength(0);
      await resolue('BLOQUE_EN_FIN');
    });
  });

  describe('ignorer avec motif', () => {
    let alerte: AlerteResume;

    beforeAll(async () => {
      await prisma.projet.update({
        where: { code: 'P002' },
        data: { dateFinPrevue: jourDate(-2) },
      });
      await recalculer();
      [alerte] = (await activesDe('DATE_DEPASSEE')) as [AlerteResume];
    });

    it('tout le monde lit les alertes ; seul le coordinateur les ignore, avec un motif', async () => {
      await membre.get('/api/v1/alertes').expect(200);
      await awa
        .post(`/api/v1/alertes/${alerte.id}/ignorer`)
        .send({ motif: 'Report validé' })
        .expect(403);
      await membre.post('/api/v1/alertes/recalcul').expect(403);
      await coordinateur
        .post(`/api/v1/alertes/${alerte.id}/ignorer`)
        .send({ motif: ' ' })
        .expect(400);

      const ignoree = (
        await coordinateur
          .post(`/api/v1/alertes/${alerte.id}/ignorer`)
          .send({ motif: 'Report validé par le client' })
          .expect(200)
      ).body as AlerteResume;
      expect(ignoree).toMatchObject({
        statut: 'IGNOREE',
        motif: 'Report validé par le client',
        ignoreePar: 'Mariama DIOUF',
      });
      await coordinateur
        .post(`/api/v1/alertes/${alerte.id}/ignorer`)
        .send({ motif: 'Encore' })
        .expect(409);
    });

    it('une alerte ignorée ne revient pas tant que la condition dure', async () => {
      await recalculer();
      expect(await activesDe('DATE_DEPASSEE')).toHaveLength(0);
      expect((await alertes('?statut=IGNOREE')).alertes).toMatchObject([{ id: alerte.id }]);
      expect((await alertes()).compteurs.ignorees).toBe(1);
    });

    it('la condition disparaît : l’alerte ignorée est close (resolueAt), elle peut revenir ensuite', async () => {
      await awa
        .put('/api/v1/projets/P002/fiche')
        .send(fiche({ dateFinPrevue: '2027-09-30' }))
        .expect(200);
      await recalculer();
      const close = await prisma.alerte.findUniqueOrThrow({ where: { id: alerte.id } });
      expect(close.statut).toBe('IGNOREE');
      expect(close.resolueAt).not.toBeNull();
      expect((await alertes('?statut=IGNOREE')).alertes).toHaveLength(0);

      await prisma.projet.update({
        where: { code: 'P002' },
        data: { dateFinPrevue: jourDate(-1) },
      });
      await recalculer();
      expect(await activesDe('DATE_DEPASSEE')).toHaveLength(1);
    });

    it('la base exige un motif pour une alerte ignorée (CHECK)', async () => {
      const [active] = await activesDe('DATE_DEPASSEE');
      await expect(
        prisma.alerte.update({ where: { id: active!.id }, data: { statut: 'IGNOREE' } }),
      ).rejects.toThrow();
    });
  });

  describe('récapitulatif quotidien des alertes critiques', () => {
    it('un e-mail par coordinateur, une seule fois par jour, rien sans nouvelle alerte critique', async () => {
      const planification = app.get(PlanificationNotificationsService);
      const maintenant = new Date();
      const aujourdhui = decaler(0);
      expect(await planification.planifierRecapAlertes(aujourdhui, maintenant)).toBe(1);
      expect(await planification.planifierRecapAlertes(aujourdhui, maintenant)).toBe(0);
      const recap = await prisma.notification.findFirstOrThrow({ where: { type: 'ALERTE' } });
      expect(recap.sujet).toMatch(/nouvelles? alertes? critiques?/);
      expect(recap.contenu).toContain('P002');

      // Le lendemain, plus rien de nouveau depuis 24 h : pas d'e-mail
      const demain = new Date(maintenant.getTime() + 25 * 3600_000);
      expect(await planification.planifierRecapAlertes(decaler(1), demain)).toBe(0);
    });
  });
});
