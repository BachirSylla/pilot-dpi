import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import {
  type ActionDetail,
  type FiltresActions,
  FiltresActionsSchema,
  type ModifierAction,
  ModifierActionSchema,
} from '@pilot-dpi/contrats';
import { UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ActionsService } from './actions.service.js';

@Controller('actions')
export class ActionsController {
  constructor(private readonly service: ActionsService) {}

  /** `?responsable=moi&statut=ouvertes` : « Mes actions » */
  @Get()
  lister(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Query(new ZodValidationPipe(FiltresActionsSchema)) filtres: FiltresActions,
  ): Promise<ActionDetail[]> {
    return this.service.lister(moi, filtres);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<ActionDetail> {
    return this.service.detail(id);
  }

  /** Statut (chacun pour les siennes), échéance, libellé, responsable (coordinateur). */
  @Patch(':id')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierActionSchema)) corps: ModifierAction,
  ): Promise<ActionDetail> {
    return this.service.modifier(moi, id, corps);
  }
}
