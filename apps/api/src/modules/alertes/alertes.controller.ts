import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  type AlerteResume,
  type BilanCalculAlertes,
  type FiltresAlertes,
  FiltresAlertesSchema,
  type IgnorerAlerte,
  IgnorerAlerteSchema,
  type ListeAlertes,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { AlertesService } from './alertes.service.js';

/** Alertes (F8) : lisibles par tous ; seul le coordinateur les ignore. */
@Controller('alertes')
export class AlertesController {
  constructor(private readonly alertes: AlertesService) {}

  @Get()
  lister(
    @Query(new ZodValidationPipe(FiltresAlertesSchema)) filtres: FiltresAlertes,
  ): Promise<ListeAlertes> {
    return this.alertes.lister(filtres);
  }

  @Post('recalcul')
  @HttpCode(200)
  @Roles('COORDINATEUR')
  recalculer(): Promise<BilanCalculAlertes> {
    return this.alertes.recalculer();
  }

  @Post(':id/ignorer')
  @HttpCode(200)
  @Roles('COORDINATEUR')
  ignorer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(IgnorerAlerteSchema)) donnees: IgnorerAlerte,
  ): Promise<AlerteResume> {
    return this.alertes.ignorer(moi.id, id, donnees.motif);
  }
}
