import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  type CreerJalon,
  CreerJalonSchema,
  type CreerRisque,
  CreerRisqueSchema,
  type JalonDetail,
  type ModifierJalon,
  ModifierJalonSchema,
  type ModifierRisque,
  ModifierRisqueSchema,
  type RisqueDetail,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { SuiviService } from './suivi.service.js';

/** Jalons et risques : coordinateur, ou responsable du projet (vérifié dans le service). */
@Controller()
@Roles('COORDINATEUR', 'RESPONSABLE')
export class SuiviController {
  constructor(private readonly service: SuiviService) {}

  @Post('projets/:code/jalons')
  creerJalon(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(CreerJalonSchema)) corps: CreerJalon,
  ): Promise<JalonDetail> {
    return this.service.creerJalon(moi, code, corps);
  }

  @Patch('jalons/:id')
  modifierJalon(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierJalonSchema)) corps: ModifierJalon,
  ): Promise<JalonDetail> {
    return this.service.modifierJalon(moi, id, corps);
  }

  @Delete('jalons/:id')
  @HttpCode(204)
  supprimerJalon(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimerJalon(moi, id);
  }

  @Post('projets/:code/risques')
  creerRisque(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(CreerRisqueSchema)) corps: CreerRisque,
  ): Promise<RisqueDetail> {
    return this.service.creerRisque(moi, code, corps);
  }

  @Patch('risques/:id')
  modifierRisque(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierRisqueSchema)) corps: ModifierRisque,
  ): Promise<RisqueDetail> {
    return this.service.modifierRisque(moi, id, corps);
  }

  @Delete('risques/:id')
  @HttpCode(204)
  supprimerRisque(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimerRisque(moi, id);
  }
}
