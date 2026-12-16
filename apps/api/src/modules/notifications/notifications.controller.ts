import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  type FileNotifications,
  type FiltresNotifications,
  FiltresNotificationsSchema,
  type NotificationResume,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { NotificationsService } from './notifications.service.js';

/** Administration : la file des notifications et le bouton « Réessayer ». */
@Controller('notifications')
@Roles('COORDINATEUR')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  lister(
    @Query(new ZodValidationPipe(FiltresNotificationsSchema)) filtres: FiltresNotifications,
  ): Promise<FileNotifications> {
    return this.notifications.lister(filtres.statut);
  }

  @Post(':id/reessai')
  reessayer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationResume> {
    return this.notifications.reessayer(moi.id, id);
  }
}
