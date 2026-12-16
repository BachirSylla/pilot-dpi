import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { ProjetsController } from './projets.controller.js';
import { ProjetsService } from './projets.service.js';
import { SuiviController } from './suivi.controller.js';
import { SuiviService } from './suivi.service.js';

@Module({
  imports: [ActionsModule],
  controllers: [ProjetsController, SuiviController],
  providers: [ProjetsService, SuiviService],
  exports: [ProjetsService],
})
export class ProjetsModule {}
