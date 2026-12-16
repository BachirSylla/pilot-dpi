import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ReponseSanteSchema } from '@pilot-dpi/contrats';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configurerApplication } from '../src/configurer-application.js';

describe('GET /api/v1/sante', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configurerApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('répond 200 avec le contrat de santé', async () => {
    const reponse = await request(app.getHttpServer()).get('/api/v1/sante').expect(200);
    expect(ReponseSanteSchema.safeParse(reponse.body).success).toBe(true);
  });

  it("n'expose pas la route sans le préfixe /api/v1", async () => {
    await request(app.getHttpServer()).get('/sante').expect(404);
  });
});
