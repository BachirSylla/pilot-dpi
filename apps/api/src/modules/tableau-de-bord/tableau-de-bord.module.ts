import { Module } from '@nestjs/common';
import { AlertesModule } from '../alertes/alertes.module.js';
import { TableauDeBordController } from './tableau-de-bord.controller.js';
import { TableauDeBordService } from './tableau-de-bord.service.js';

@Module({
  imports: [AlertesModule],
  controllers: [TableauDeBordController],
  providers: [TableauDeBordService],
})
export class TableauDeBordModule {}
