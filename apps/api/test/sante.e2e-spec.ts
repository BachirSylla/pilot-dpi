import type { NestExpressApplication } from '@nestjs/platform-express';
import { ReponseSanteSchema } from '@pilot-dpi/contrats';
import request from 'supertest';
import { creerApplication } from './outils.js';

describe('GET /api/v1/sante', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await creerApplication();
  });

  afterAll(async () => {
    await app.close();
  });

  it('répond 200 sans être connecté, avec le contrat de santé', async () => {
    const reponse = await request(app.getHttpServer()).get('/api/v1/sante').expect(200);
    expect(ReponseSanteSchema.safeParse(reponse.body).success).toBe(true);
  });

  it("n'expose pas la route sans le préfixe /api/v1", async () => {
    await request(app.getHttpServer()).get('/sante').expect(404);
  });
});
