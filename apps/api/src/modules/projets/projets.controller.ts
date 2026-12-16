import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  type CreerProjet,
  CreerProjetSchema,
  type FiltresProjets,
  FiltresProjetsSchema,
  type MajFiche,
  MajFicheSchema,
  type ModifierProjet,
  ModifierProjetSchema,
  type Page,
  type ProjetDetail,
  type ProjetResume,
  type ResponsablesProjet,
  ResponsablesProjetSchema,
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

  /** Informations du coordinateur : nom, client, priorité, charge, budget (RG-12). */
  @Patch(':code')
  @Roles('COORDINATEUR')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(ModifierProjetSchema)) corps: ModifierProjet,
  ): Promise<ProjetDetail> {
    return this.service.modifier(moi, code, corps);
  }

  /** Mise à jour de la fiche (F2) : coordinateur, ou responsable du projet. */
  @Put(':code/fiche')
  @Roles('COORDINATEUR', 'RESPONSABLE')
  mettreAJourFiche(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(MajFicheSchema)) corps: MajFiche,
  ): Promise<ProjetDetail> {
    return this.service.mettreAJourFiche(moi, code, corps);
  }

  /** « Rien de nouveau » : valide la fiche sans changement. */
  @Post(':code/fiche/validation')
  @HttpCode(200)
  @Roles('COORDINATEUR', 'RESPONSABLE')
  validerSansChangement(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
  ): Promise<ProjetDetail> {
    return this.service.validerSansChangement(moi, code);
  }

  @Put(':code/responsables')
  @Roles('COORDINATEUR')
  definirResponsables(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(ResponsablesProjetSchema)) corps: ResponsablesProjet,
  ): Promise<ProjetDetail> {
    return this.service.definirResponsables(moi, code, corps);
  }
}
