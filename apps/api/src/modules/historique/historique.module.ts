import { Module } from '@nestjs/common';
import { HistoriqueController } from './historique.controller.js';
import { HistoriqueService } from './historique.service.js';

/** Lecture seule de la table `historique`, écrite uniquement par le trigger. */
@Module({
  controllers: [HistoriqueController],
  providers: [HistoriqueService],
  exports: [HistoriqueService],
})
export class HistoriqueModule {}
