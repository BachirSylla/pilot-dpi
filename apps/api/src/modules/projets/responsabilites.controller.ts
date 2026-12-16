import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  type Desactivation,
  DesactivationSchema,
  type ResponsabilitesUtilisateur,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ProjetsService } from './projets.service.js';

/**
 * Désactivation d'un utilisateur avec réaffectation (RG-15). Servi par le module projets,
 * propriétaire de `projet_responsables`, qui passe par les services publics des modules
 * actions et utilisateurs pour leurs tables.
 */
@Controller('utilisateurs/:id')
@Roles('COORDINATEUR')
export class ResponsabilitesController {
  constructor(private readonly projets: ProjetsService) {}

  /** Ce que la personne porte : projets (principal ou co) et actions ouvertes. */
  @Get('responsabilites')
  responsabilites(@Param('id', ParseUUIDPipe) id: string): Promise<ResponsabilitesUtilisateur> {
    return this.projets.responsabilites(id);
  }

  /** Réaffecte ce que le coordinateur a choisi, puis désactive le compte, en une transaction. */
  @Post('desactivation')
  @HttpCode(204)
  async desactiver(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(DesactivationSchema)) corps: Desactivation,
  ): Promise<void> {
    await this.projets.desactiverUtilisateur(moi, id, corps);
  }
}
