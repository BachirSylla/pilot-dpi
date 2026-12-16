import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurerApplication } from './configurer-application.js';

async function demarrer(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configurerApplication(app);
  // La validation Zod des variables d'environnement arrive à l'étape 1
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
}

await demarrer();
