import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  type FileNotifications,
  type FiltresNotifications,
  FiltresNotificationsSchema,
  type NotificationResume,
  type ResultatRelanceFiches,
} from '@pilot-dpi/contrats';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { NotificationsService } from './notifications.service.js';
import { PlanificationNotificationsService } from './planification.service.js';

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

/** « Relancer les retardataires » : rappel immédiat des fiches pas à jour avant une réunion. */
@Controller('reunions/:numero/relance-fiches')
@Roles('COORDINATEUR')
export class RelanceFichesController {
  constructor(
    private readonly planification: PlanificationNotificationsService,
    private readonly horloge: Horloge,
  ) {}

  @Post()
  @HttpCode(200)
  async relancer(@Param('numero', ParseIntPipe) numero: number): Promise<ResultatRelanceFiches> {
    const aujourdhui = dateDuJour(this.horloge.maintenant());
    return { personnes: await this.planification.relancerRetardataires(numero, aujourdhui) };
  }
}
