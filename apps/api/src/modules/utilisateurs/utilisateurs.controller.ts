import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  type CreerUtilisateur,
  CreerUtilisateurSchema,
  type ModifierUtilisateur,
  ModifierUtilisateurSchema,
  type ReinitialiserMotDePasse,
  ReinitialiserMotDePasseSchema,
  type UtilisateurResume,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { UtilisateursService } from './utilisateurs.service.js';

@Controller('utilisateurs')
export class UtilisateursController {
  constructor(private readonly service: UtilisateursService) {}

  /** Tous les rôles : sert aux filtres par responsable et à l'autocomplétion. */
  @Get()
  lister(): Promise<UtilisateurResume[]> {
    return this.service.lister();
  }

  @Post()
  @Roles('COORDINATEUR')
  creer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(CreerUtilisateurSchema)) corps: CreerUtilisateur,
  ): Promise<UtilisateurResume> {
    return this.service.creer(moi.id, corps);
  }

  @Patch(':id')
  @Roles('COORDINATEUR')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierUtilisateurSchema)) corps: ModifierUtilisateur,
  ): Promise<UtilisateurResume> {
    return this.service.modifier(moi.id, id, corps);
  }

  @Post(':id/reinitialiser-mot-de-passe')
  @HttpCode(204)
  @Roles('COORDINATEUR')
  async reinitialiser(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ReinitialiserMotDePasseSchema)) corps: ReinitialiserMotDePasse,
  ): Promise<void> {
    await this.service.reinitialiserMotDePasse(moi.id, id, corps.motDePasseTemporaire);
  }
}
