import { resolve } from 'node:path';
import { config } from 'dotenv';
import { RACINE_DEPOT } from './configuration.js';

/** Un seul fichier .env, à la racine du dépôt. Les variables déjà définies gagnent. */
export function chargerEnv(): void {
  config({ path: resolve(RACINE_DEPOT, '.env'), quiet: true });
}
