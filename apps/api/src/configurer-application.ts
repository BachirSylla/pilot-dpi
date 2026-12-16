import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { FiltreErreurs } from './commun/erreurs/filtre-erreurs.js';
import { CONFIGURATION, type Configuration } from './config/configuration.js';

/** Réglages communs à l'application réelle et aux tests de bout en bout. */
export function configurerApplication(app: NestExpressApplication): void {
  const config = app.get<Configuration>(CONFIGURATION);

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.URL_WEB, credentials: true });
  app.useGlobalFilters(new FiltreErreurs());
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  if (config.SERVIR_WEB) servirWeb(app, config.DOSSIER_WEB);
}

/**
 * Environnement de test (Render, D30) : l'API sert aussi le build du web, sur la même
 * origine. Toutes les routes hors /api renvoient index.html (routage de la SPA).
 * En production, Nginx sert le web et cette option reste désactivée.
 */
function servirWeb(app: NestExpressApplication, dossier: string): void {
  const index = join(dossier, 'index.html');
  if (!existsSync(index)) {
    throw new Error(`SERVIR_WEB=true mais ${index} est introuvable : lancez d'abord pnpm build.`);
  }
  app.useStaticAssets(dossier, { index: false, maxAge: '1h' });
  app.use((requete: Request, reponse: Response, suivant: NextFunction) => {
    if (requete.method !== 'GET' || requete.path.startsWith('/api')) return suivant();
    reponse.sendFile(index);
  });
}
