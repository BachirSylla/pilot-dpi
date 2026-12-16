import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import {
  connecter,
  creerApplication,
  creerUtilisateur,
  MOT_DE_PASSE,
  viderBase,
} from './outils.js';

describe('Authentification (F9)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());
  const connexion = (email: string, motDePasse: string) =>
    http()
      .post('/api/v1/auth/connexion')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email, motDePasse });

  beforeAll(async () => {
    app = await creerApplication();
    await viderBase(app.get(PrismaService));
    await creerUtilisateur(app, {
      prenom: 'Coumba',
      nom: 'Seck',
      email: 'coumba.seck@pilot-dpi.test',
      role: 'RESPONSABLE',
    });
    await creerUtilisateur(app, {
      prenom: 'Nouveau',
      nom: 'Compte',
      email: 'nouveau@pilot-dpi.test',
      role: 'MEMBRE',
      doitChanger: true,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('connecte avec un cookie httpOnly SameSite=Lax et renvoie l’utilisateur', async () => {
    const reponse = await connexion('Coumba.Seck@pilot-dpi.test', MOT_DE_PASSE).expect(200);
    expect(reponse.body).toMatchObject({ prenom: 'Coumba', role: 'RESPONSABLE' });
    expect(reponse.body).not.toHaveProperty('motDePasseHash');
    const cookie = String(reponse.headers['set-cookie']);
    expect(cookie).toMatch(/pilot_session=.+HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("ne dit pas si l'adresse existe", async () => {
    const inconnue = await connexion('personne@pilot-dpi.test', MOT_DE_PASSE).expect(401);
    const mauvais = await connexion('coumba.seck@pilot-dpi.test', 'pas-le-bon-mdp').expect(401);
    expect(inconnue.body.message).toBe(mauvais.body.message);
    expect(mauvais.body).toMatchObject({ statut: 401, code: 'NON_CONNECTE' });
  });

  it('bloque la connexion après 5 échecs en 15 minutes', async () => {
    for (let i = 0; i < 4; i++) await connexion('bloque@pilot-dpi.test', 'faux').expect(401);
    await connexion('bloque@pilot-dpi.test', 'faux').expect(401);
    const reponse = await connexion('bloque@pilot-dpi.test', 'faux').expect(429);
    expect(reponse.body.code).toBe('TROP_DE_TENTATIVES');
  });

  it('refuse les routes protégées sans session', async () => {
    const reponse = await http().get('/api/v1/projets').expect(401);
    expect(reponse.body.code).toBe('NON_CONNECTE');
  });

  it('exige X-Requested-With sur les requêtes qui modifient des données (CSRF)', async () => {
    await http()
      .post('/api/v1/auth/connexion')
      .send({ email: 'coumba.seck@pilot-dpi.test', motDePasse: MOT_DE_PASSE })
      .expect(400);
  });

  it('impose de changer le mot de passe temporaire avant tout le reste', async () => {
    const agent = await connecter(app, 'nouveau@pilot-dpi.test');
    expect((await agent.get('/api/v1/auth/moi').expect(200)).body.doitChangerMotDePasse).toBe(true);
    await agent.get('/api/v1/projets').expect(403);

    await agent
      .post('/api/v1/auth/mot-de-passe')
      .send({ motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: 'court' })
      .expect(400);
    await agent
      .post('/api/v1/auth/mot-de-passe')
      .send({ motDePasseActuel: 'faux-mot-de-passe', nouveauMotDePasse: 'Nouveau-mdp-2026' })
      .expect(422);
    const reponse = await agent
      .post('/api/v1/auth/mot-de-passe')
      .send({ motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: 'Nouveau-mdp-2026' })
      .expect(200);
    expect(reponse.body.doitChangerMotDePasse).toBe(false);
    await agent.get('/api/v1/projets').expect(200);
  });

  it('refuse un utilisateur désactivé, même avec une session ouverte', async () => {
    const agent = await connecter(app, 'coumba.seck@pilot-dpi.test');
    await app.get(PrismaService).utilisateur.update({
      where: { email: 'coumba.seck@pilot-dpi.test' },
      data: { actif: false },
    });
    await agent.get('/api/v1/auth/moi').expect(401);
    await connexion('coumba.seck@pilot-dpi.test', MOT_DE_PASSE).expect(401);
  });

  it('déconnecte en effaçant le cookie', async () => {
    const reponse = await http()
      .post('/api/v1/auth/deconnexion')
      .set('X-Requested-With', 'XMLHttpRequest')
      .expect(204);
    expect(String(reponse.headers['set-cookie'])).toMatch(/pilot_session=;/);
  });
});
