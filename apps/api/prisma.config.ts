// Configuration Prisma 7 : l'URL de la base n'est plus dans schema.prisma.
// Un seul fichier .env, à la racine du dépôt.
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: new URL('../../.env', import.meta.url), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // `prisma generate` n'a pas besoin de la base : il doit marcher sans .env (CI, build Docker)
    url: process.env.DATABASE_URL ?? 'postgresql://DATABASE_URL-non-definie',
  },
});
