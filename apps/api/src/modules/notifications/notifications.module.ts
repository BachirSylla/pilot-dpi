import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { ParametresModule } from '../parametres/parametres.module.js';
import { ProjetsModule } from '../projets/projets.module.js';
import { ReunionsModule } from '../reunions/reunions.module.js';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module.js';
import { CANAUX_NOTIFICATION, CanalEmail } from './canaux.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { TachesNotifications } from './notifications.taches.js';
import { PlanificationNotificationsService } from './planification.service.js';

@Module({
  imports: [ActionsModule, ParametresModule, ProjetsModule, ReunionsModule, UtilisateursModule],
  controllers: [NotificationsController],
  providers: [
    CanalEmail,
    // Canaux disponibles : ajouter WhatsApp = ajouter son adaptateur ici
    {
      provide: CANAUX_NOTIFICATION,
      useFactory: (email: CanalEmail) => [email],
      inject: [CanalEmail],
    },
    NotificationsService,
    PlanificationNotificationsService,
    TachesNotifications,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
