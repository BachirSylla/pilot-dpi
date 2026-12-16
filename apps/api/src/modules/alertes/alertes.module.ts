import { Module } from '@nestjs/common';
import { ParametresModule } from '../parametres/parametres.module.js';
import { AlertesController } from './alertes.controller.js';
import { AlertesService } from './alertes.service.js';
import { TachesAlertes } from './alertes.taches.js';

@Module({
  imports: [ParametresModule],
  controllers: [AlertesController],
  providers: [AlertesService, TachesAlertes],
  exports: [AlertesService],
})
export class AlertesModule {}
