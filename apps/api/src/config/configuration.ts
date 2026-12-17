import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** Racine du dépôt (apps/api/src/config → ../../../..) */
export const RACINE_DEPOT = resolve(fileURLToPath(import.meta.url), '../../../../..');

const booleen = z
  .enum(['true', 'false', '1', '0', ''])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const vide = (v: unknown) => (v === '' ? undefined : v);

/** Booléen sans valeur par défaut : `undefined` si la variable est absente ou vide. */
const booleenOptionnel = z.preprocess(
  vide,
  z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true' || v === '1')),
);

/** Variables d'environnement, validées au démarrage : l'API refuse de démarrer sinon. */
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url('DATABASE_URL doit être une URL PostgreSQL'),
  PORT: z.coerce.number().int().positive().default(3000),
  URL_WEB: z.url().default('http://localhost:5173'),
  /**
   * Cookie de session réservé à HTTPS. Par défaut : vrai en production. À mettre à false
   * seulement si la VM est servie en HTTP simple sur le réseau interne (D84).
   */
  COOKIE_SECURISE: booleenOptionnel,
  JWT_SECRET: z.string().min(32, 'JWT_SECRET doit contenir au moins 32 caractères'),
  JWT_DUREE: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_DUREE : un nombre suivi de s, m, h ou d (ex. 8h)')
    .default('8h'),
  FUSEAU_HORAIRE: z.string().default('Africa/Dakar'),
  SWAGGER_ACTIF: booleen,
  SMTP_HOTE: z.preprocess(vide, z.string().optional()),
  SMTP_PORT: z.preprocess(vide, z.coerce.number().int().positive().optional()),
  SMTP_UTILISATEUR: z.preprocess(vide, z.string().optional()),
  SMTP_MOT_DE_PASSE: z.preprocess(vide, z.string().optional()),
  EMAIL_EXPEDITEUR: z.preprocess(vide, z.string().optional()),
  STOCKAGE_DOSSIER: z.string().default('./donnees/fichiers'),
  ADMIN_EMAIL: z.preprocess(vide, z.email().optional()),
  ADMIN_MOT_DE_PASSE_TEMPORAIRE: z.preprocess(vide, z.string().min(10).optional()),
  /** Environnement de test (Render) : l'API sert aussi le build du web (D30) */
  SERVIR_WEB: booleen,
  // Chemin relatif à la racine du dépôt (ou absolu)
  DOSSIER_WEB: z
    .string()
    .default('apps/web/dist')
    .transform((chemin) => resolve(RACINE_DEPOT, chemin)),
});

export type Configuration = Omit<z.infer<typeof EnvSchema>, 'COOKIE_SECURISE'> & {
  COOKIE_SECURISE: boolean;
};

/** Jeton d'injection de la configuration validée. */
export const CONFIGURATION = Symbol('CONFIGURATION');

export function lireConfiguration(env: NodeJS.ProcessEnv = process.env): Configuration {
  // Sur Render (test), l'adresse publique du service est fournie par RENDER_EXTERNAL_URL
  const urlWeb = env.URL_WEB || env.RENDER_EXTERNAL_URL;
  const resultat = EnvSchema.safeParse(urlWeb ? { ...env, URL_WEB: urlWeb } : env);
  if (!resultat.success) {
    const erreurs = resultat.error.issues
      .map((i) => `  - ${i.path.join('.')} : ${i.message}`)
      .join('\n');
    throw new Error(`Configuration invalide :\n${erreurs}`);
  }
  const { COOKIE_SECURISE, ...reste } = resultat.data;
  return { ...reste, COOKIE_SECURISE: COOKIE_SECURISE ?? reste.NODE_ENV === 'production' };
}

/** Durée « 8h » → millisecondes (durée du cookie de session). */
export function dureeEnMs(duree: string): number {
  const valeur = Number(duree.slice(0, -1));
  const unite = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[duree.slice(-1)] ?? 0;
  return valeur * unite;
}
