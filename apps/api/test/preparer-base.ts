import { execSync } from 'node:child_process';
import pg from 'pg';
import { urlBaseDeTest } from './base-de-test.js';

/** Crée la base de test si besoin et y applique les migrations (une fois par exécution). */
export default async function preparerBase(): Promise<void> {
  const url = new URL(urlBaseDeTest());
  const nomBase = url.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';

  const client = new pg.Client({ connectionString: admin.toString() });
  try {
    await client.connect();
  } catch (erreur) {
    throw new Error(
      `PostgreSQL de test injoignable (${url.host}). Lancez : docker compose -f docker-compose.dev.yml up -d\n${String(erreur)}`,
      { cause: erreur },
    );
  }
  const existe = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [nomBase]);
  if (existe.rowCount === 0) await client.query(`CREATE DATABASE "${nomBase}"`);
  await client.end();

  execSync('pnpm exec prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: 'pipe',
  });
}
