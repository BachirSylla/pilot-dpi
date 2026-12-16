import { Module } from '@nestjs/common';
import { ProjetsModule } from '../projets/projets.module.js';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module.js';
import { ExportController } from './export.controller.js';
import { ExportService } from './export.service.js';
import { ImportController } from './import.controller.js';
import { ImportService } from './import.service.js';

@Module({
  imports: [ProjetsModule, UtilisateursModule],
  controllers: [ImportController, ExportController],
  providers: [ImportService, ExportService],
})
export class ImportExportModule {}
