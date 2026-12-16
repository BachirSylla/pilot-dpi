import type { INestApplication } from '@nestjs/common';

/** Réglages communs à l'application réelle et aux tests de bout en bout. */
export function configurerApplication(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.URL_WEB ?? 'http://localhost:5173',
    credentials: true,
  });
}
