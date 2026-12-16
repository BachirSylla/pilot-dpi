import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  type CreerProjet,
  CreerProjetSchema,
  type FiltresProjets,
  FiltresProjetsSchema,
  type Page,
  type ProjetDetail,
  type ProjetResume,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ProjetsService } from './projets.service.js';

@Controller('projets')
export class ProjetsController {
  constructor(private readonly service: ProjetsService) {}

  @Get()
  lister(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Query(new ZodValidationPipe(FiltresProjetsSchema)) filtres: FiltresProjets,
  ): Promise<Page<ProjetResume>> {
    return this.service.lister(filtres, moi.role);
  }

  @Get(':code')
  detail(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
  ): Promise<ProjetDetail> {
    return this.service.detail(code, moi.role);
  }

  @Post()
  @Roles('COORDINATEUR')
  creer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(CreerProjetSchema)) corps: CreerProjet,
  ): Promise<ProjetDetail> {
    return this.service.creer(moi.id, corps);
  }
}
