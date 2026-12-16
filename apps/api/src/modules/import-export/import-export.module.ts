import { Module } from '@nestjs/common';
import { ProjetsModule } from '../projets/projets.module.js';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module.js';
import { ImportController } from './import.controller.js';
import { ImportService } from './import.service.js';

@Module({
  imports: [ProjetsModule, UtilisateursModule],
  controllers: [ImportController],
  providers: [ImportService],
})
export class ImportExportModule {}
