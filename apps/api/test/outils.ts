import type { Role } from '@pilot-dpi/contrats';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { HachageMotDePasse } from '../src/commun/auth/hachage.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { configurerApplication } from '../src/configurer-application.js';

export const MOT_DE_PASSE = 'MotDePasse-2026';

export async function creerApplication(
  surcharger: (constructeur: TestingModuleBuilder) => TestingModuleBuilder = (c) => c,
): Promise<NestExpressApplication> {
  const module = await surcharger(Test.createTestingModule({ imports: [AppModule] })).compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  configurerApplication(app);
  await app.init();
  return app;
}

/** Vide toutes les tables (sauf les paramètres) et remet la séquence des codes à P001. */
export async function viderBase(prisma: PrismaService): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('parametres', '_prisma_migrations')`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
  await prisma.$queryRaw`SELECT setval('seq_code_projet', 1, false)`;
}

export async function creerUtilisateur(
  app: NestExpressApplication,
  donnees: { prenom: string; nom: string; email: string; role: Role; doitChanger?: boolean },
) {
  const prisma = app.get(PrismaService);
  const hachage = app.get(HachageMotDePasse);
  return prisma.utilisateur.create({
    data: {
      prenom: donnees.prenom,
      nom: donnees.nom,
      email: donnees.email,
      role: donnees.role,
      doitChangerMotDePasse: donnees.doitChanger ?? false,
      motDePasseHash: await hachage.hacher(MOT_DE_PASSE),
    },
  });
}

/** Agent supertest connecté (garde le cookie de session) et qui pose X-Requested-With. */
export async function connecter(app: NestExpressApplication, email: string) {
  const agent = request.agent(app.getHttpServer());
  agent.set('X-Requested-With', 'XMLHttpRequest');
  await agent.post('/api/v1/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE }).expect(200);
  return agent;
}
