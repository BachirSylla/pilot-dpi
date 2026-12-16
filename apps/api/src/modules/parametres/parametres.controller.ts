import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import {
  type CleParametre,
  CleParametreSchema,
  type ModifierParametre,
  ModifierParametreSchema,
  type ParametreResume,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ParametresService } from './parametres.service.js';

@Controller('parametres')
@Roles('COORDINATEUR')
export class ParametresController {
  constructor(private readonly service: ParametresService) {}

  @Get()
  lister(): Promise<ParametreResume[]> {
    return this.service.lister();
  }

  @Patch(':cle')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('cle', new ZodValidationPipe(CleParametreSchema)) cle: CleParametre,
    @Body(new ZodValidationPipe(ModifierParametreSchema)) corps: ModifierParametre,
  ): Promise<ParametreResume> {
    return this.service.modifier(moi.id, cle, corps.valeur);
  }
}
