import { chargerEnv } from '../src/config/charger-env.js';

/**
 * URL de la base de test : DATABASE_URL_TEST, ou à défaut DATABASE_URL dont le nom
 * de base reçoit le suffixe « _test ». La base de développement n'est jamais touchée.
 */
export function urlBaseDeTest(): string {
  chargerEnv();
  if (process.env.DATABASE_URL_TEST) return process.env.DATABASE_URL_TEST;
  const source = process.env.DATABASE_URL;
  if (!source) throw new Error('DATABASE_URL absente : copiez .env.example en .env');
  const url = new URL(source);
  url.pathname = `${url.pathname.replace(/_test$/, '')}_test`;
  return url.toString();
}
