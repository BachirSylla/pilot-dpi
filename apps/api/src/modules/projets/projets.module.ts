import { Module } from '@nestjs/common';
import { ProjetsController } from './projets.controller.js';
import { ProjetsService } from './projets.service.js';

@Module({
  controllers: [ProjetsController],
  providers: [ProjetsService],
  exports: [ProjetsService],
})
export class ProjetsModule {}
