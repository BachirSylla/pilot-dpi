import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Page, ProjetDetail, ProjetResume } from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

describe('Projets', () => {
  let app: NestExpressApplication;
  let coordinateur: TestAgent;
  let responsable: TestAgent;
  let membre: TestAgent;
  let idResponsable: string;
  let idMembre: string;

  const nouveauProjet = (surcharge: Record<string, unknown> = {}) => ({
    nom: 'Portail Emploi',
    dateDebut: '2026-01-05',
    dateFinPrevue: '2026-06-30',
    responsablePrincipalId: idResponsable,
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 40,
    budgetPrevu: 25_000_000,
    budgetConsomme: 4_000_000,
    ...surcharge,
  });

  beforeAll(async () => {
    app = await creerApplication();
    await viderBase(app.get(PrismaService));
    await creerUtilisateur(app, {
      prenom: 'Mariama',
      nom: 'Diouf',
      email: 'coordinateur@pilot-dpi.test',
      role: 'COORDINATEUR',
    });
    idResponsable = (
      await creerUtilisateur(app, {
        prenom: 'Awa',
        nom: 'Diallo',
        email: 'awa.diallo@pilot-dpi.test',
        role: 'RESPONSABLE',
      })
    ).id;
    idMembre = (
      await creerUtilisateur(app, {
        prenom: 'Ibou',
        nom: 'Kane',
        email: 'ibou.kane@pilot-dpi.test',
        role: 'MEMBRE',
      })
    ).id;
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    responsable = await connecter(app, 'awa.diallo@pilot-dpi.test');
    membre = await connecter(app, 'ibou.kane@pilot-dpi.test');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('création par le coordinateur (F1)', () => {
    it('attribue le code P001 et enregistre le responsable principal', async () => {
      const reponse = await coordinateur
        .post('/api/v1/projets')
        .send(nouveauProjet({ coResponsableIds: [idMembre] }))
        .expect(201);
      const projet = reponse.body as ProjetDetail;
      expect(projet.code).toBe('P001');
      expect(projet.responsables.map((r) => [r.prenom, r.principal])).toEqual([
        ['Awa', true],
        ['Ibou', false],
      ]);
    });

    it('RG-05 : refuse un projet sans dates ni responsable principal', async () => {
      const reponse = await coordinateur
        .post('/api/v1/projets')
        .send({ nom: 'Incomplet' })
        .expect(400);
      expect(reponse.body.code).toBe('ENTREE_INVALIDE');
      expect(reponse.body.details.map((d: { champ: string }) => d.champ)).toEqual(
        expect.arrayContaining(['dateDebut', 'dateFinPrevue', 'responsablePrincipalId']),
      );
    });

    it('RG-03 : refuse une fin prévue antérieure au début (422)', async () => {
      const reponse = await coordinateur
        .post('/api/v1/projets')
        .send(nouveauProjet({ nom: 'Dates', dateFinPrevue: '2025-12-31' }))
        .expect(422);
      expect(reponse.body).toMatchObject({ code: 'REGLE_METIER', regle: 'RG-03' });
    });

    it('RG-07 : refuse un projet au rouge sans action ouverte', async () => {
      const reponse = await coordinateur
        .post('/api/v1/projets')
        .send(nouveauProjet({ nom: 'Rouge', meteo: 'ROUGE', faitMarquant: 'Serveur absent' }))
        .expect(422);
      expect(reponse.body.regle).toBe('RG-07');
    });

    it('refuse la création à un responsable et à un membre (403)', async () => {
      await responsable
        .post('/api/v1/projets')
        .send(nouveauProjet({ nom: 'Non' }))
        .expect(403);
      await membre
        .post('/api/v1/projets')
        .send(nouveauProjet({ nom: 'Non' }))
        .expect(403);
    });
  });

  describe('RG-12 : budget réservé au coordinateur', () => {
    it('le coordinateur voit le budget dans la liste et la fiche', async () => {
      const liste = (await coordinateur.get('/api/v1/projets').expect(200))
        .body as Page<ProjetResume>;
      expect(liste.elements[0]).toMatchObject({
        budgetPrevu: 25_000_000,
        budgetConsomme: 4_000_000,
      });
      const fiche = (await coordinateur.get('/api/v1/projets/P001').expect(200))
        .body as ProjetDetail;
      expect(fiche.budgetPrevu).toBe(25_000_000);
    });

    it.each([
      ['un responsable', () => responsable],
      ['un membre', () => membre],
    ])('%s ne reçoit pas le budget, ni dans la liste ni dans la fiche', async (_role, agent) => {
      const liste = (await agent().get('/api/v1/projets').expect(200)).body as Page<ProjetResume>;
      expect(liste.total).toBe(1);
      expect(liste.elements[0]).not.toHaveProperty('budgetPrevu');
      expect(liste.elements[0]).not.toHaveProperty('budgetConsomme');
      const fiche = await agent().get('/api/v1/projets/P001').expect(200);
      expect(fiche.body).not.toHaveProperty('budgetPrevu');
      expect(fiche.body).not.toHaveProperty('budgetConsomme');
      expect(fiche.text).not.toContain('25000000');
    });
  });

  describe('liste (F1)', () => {
    beforeAll(async () => {
      await coordinateur
        .post('/api/v1/projets')
        .send(
          nouveauProjet({
            nom: 'Archivage X',
            statut: 'SUSPENDU',
            meteo: undefined,
            avancement: 90,
          }),
        )
        .expect(201);
    });

    it('filtre par statut et cherche par nom ou par code', async () => {
      const suspendus = await coordinateur.get('/api/v1/projets?statut=SUSPENDU').expect(200);
      expect(suspendus.body.elements.map((p: ProjetResume) => p.code)).toEqual(['P002']);
      const recherche = await membre.get('/api/v1/projets?recherche=archiv').expect(200);
      expect(recherche.body.total).toBe(1);
      const parCode = await membre.get('/api/v1/projets?recherche=p001').expect(200);
      expect(parCode.body.elements[0].nom).toBe('Portail Emploi');
    });

    it('trie par avancement décroissant et filtre les fiches à compléter', async () => {
      const tri = await membre.get('/api/v1/projets?tri=avancement:desc').expect(200);
      expect(tri.body.elements.map((p: ProjetResume) => p.code)).toEqual(['P002', 'P001']);
      const aCompleter = await membre.get('/api/v1/projets?aCompleter=true').expect(200);
      expect(aCompleter.body.total).toBe(2); // client à renseigner
    });

    it('refuse un filtre invalide avec un message clair', async () => {
      const reponse = await membre.get('/api/v1/projets?statut=PERDU').expect(400);
      expect(reponse.body.code).toBe('ENTREE_INVALIDE');
    });

    it('renvoie 404 pour un code inconnu', async () => {
      const reponse = await membre.get('/api/v1/projets/P404').expect(404);
      expect(reponse.body.code).toBe('INTROUVABLE');
    });
  });
});
