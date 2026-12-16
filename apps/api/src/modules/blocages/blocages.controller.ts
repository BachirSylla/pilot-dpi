import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type BlocageDetail,
  type CreerBlocage,
  CreerBlocageSchema,
  type FiltresBlocages,
  FiltresBlocagesSchema,
  type ModifierBlocage,
  ModifierBlocageSchema,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { BlocagesService } from './blocages.service.js';

@Controller('blocages')
export class BlocagesController {
  constructor(private readonly service: BlocagesService) {}

  @Get()
  lister(
    @Query(new ZodValidationPipe(FiltresBlocagesSchema)) filtres: FiltresBlocages,
  ): Promise<BlocageDetail[]> {
    return this.service.lister(filtres);
  }

  @Post()
  @Roles('COORDINATEUR', 'RESPONSABLE')
  creer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(CreerBlocageSchema)) corps: CreerBlocage,
  ): Promise<BlocageDetail> {
    return this.service.creer(moi, corps);
  }

  @Patch(':id')
  @Roles('COORDINATEUR', 'RESPONSABLE')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierBlocageSchema)) corps: ModifierBlocage,
  ): Promise<BlocageDetail> {
    return this.service.modifier(moi, id, corps);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles('COORDINATEUR', 'RESPONSABLE')
  supprimer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimer(moi, id);
  }

  @Put(':id/projets/:code')
  @Roles('COORDINATEUR', 'RESPONSABLE')
  lier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('code') code: string,
  ): Promise<BlocageDetail> {
    return this.service.lier(moi, id, code);
  }

  @Delete(':id/projets/:code')
  @Roles('COORDINATEUR', 'RESPONSABLE')
  delier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('code') code: string,
  ): Promise<BlocageDetail> {
    return this.service.delier(moi, id, code);
  }
}
