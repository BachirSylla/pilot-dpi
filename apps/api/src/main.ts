import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { chargerEnv } from './config/charger-env.js';
import { CONFIGURATION, type Configuration } from './config/configuration.js';
import { configurerApplication } from './configurer-application.js';

async function demarrer(): Promise<void> {
  chargerEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configurerApplication(app);
  app.enableShutdownHooks();
  await app.listen(app.get<Configuration>(CONFIGURATION).PORT);
}

await demarrer();
