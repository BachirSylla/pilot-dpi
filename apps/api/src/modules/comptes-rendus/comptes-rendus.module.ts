import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ReunionsModule } from '../reunions/reunions.module.js';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module.js';
import { ComptesRendusController } from './comptes-rendus.controller.js';
import { ComptesRendusService } from './comptes-rendus.service.js';

@Module({
  imports: [ActionsModule, NotificationsModule, ReunionsModule, UtilisateursModule],
  controllers: [ComptesRendusController],
  providers: [ComptesRendusService],
  exports: [ComptesRendusService],
})
export class ComptesRendusModule {}
