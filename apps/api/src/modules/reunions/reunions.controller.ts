import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  type ActionDetail,
  type AjouterParticipant,
  AjouterParticipantSchema,
  type BilanCloture,
  type ChangerPresence,
  type CreerActionReunion,
  CreerActionReunionSchema,
  type CreerDecision,
  CreerDecisionSchema,
  type CreerPointDivers,
  CreerPointDiversSchema,
  type DecisionDetail,
  type ListeReunions,
  type ModifierDecision,
  ModifierDecisionSchema,
  type ModifierPointDivers,
  ModifierPointDiversSchema,
  type ModifierReunion,
  ModifierReunionSchema,
  type NotesProjet,
  NotesProjetSchema,
  type OrdrePassage,
  OrdrePassageSchema,
  type PlanifierReunion,
  PlanifierReunionSchema,
  type PointDiversDetail,
  PresenceSchema,
  type ReunionDetail,
  type SeanceReunion,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ReunionsService } from './reunions.service.js';

/** Lecture pour tous ; planifier, ouvrir, animer, clôturer : coordinateur (§2). */
@Controller('reunions')
export class ReunionsController {
  constructor(private readonly service: ReunionsService) {}

  @Get()
  lister(): Promise<ListeReunions> {
    return this.service.lister();
  }

  @Get(':numero')
  detail(@Param('numero', ParseIntPipe) numero: number): Promise<ReunionDetail> {
    return this.service.detail(numero);
  }

  @Get(':numero/seance')
  seance(@Param('numero', ParseIntPipe) numero: number): Promise<SeanceReunion> {
    return this.service.seance(numero);
  }

  @Post()
  @Roles('COORDINATEUR')
  planifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(PlanifierReunionSchema)) corps: PlanifierReunion,
  ): Promise<ReunionDetail> {
    return this.service.planifier(moi, corps);
  }

  @Patch(':numero')
  @Roles('COORDINATEUR')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(ModifierReunionSchema)) corps: ModifierReunion,
  ): Promise<ReunionDetail> {
    return this.service.modifier(moi, numero, corps);
  }

  @Post(':numero/participants')
  @Roles('COORDINATEUR')
  ajouterParticipant(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(AjouterParticipantSchema)) corps: AjouterParticipant,
  ): Promise<ReunionDetail> {
    return this.service.ajouterParticipant(moi, numero, corps.utilisateurId);
  }

  @Delete(':numero/participants/:utilisateurId')
  @Roles('COORDINATEUR')
  retirerParticipant(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('utilisateurId', ParseUUIDPipe) utilisateurId: string,
  ): Promise<ReunionDetail> {
    return this.service.retirerParticipant(moi, numero, utilisateurId);
  }

  @Put(':numero/participants/:utilisateurId/presence')
  @Roles('COORDINATEUR')
  presence(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('utilisateurId', ParseUUIDPipe) utilisateurId: string,
    @Body(new ZodValidationPipe(PresenceSchema)) corps: ChangerPresence,
  ): Promise<ReunionDetail> {
    return this.service.changerPresence(moi, numero, utilisateurId, corps);
  }

  @Post(':numero/ouverture')
  @HttpCode(200)
  @Roles('COORDINATEUR')
  ouvrir(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
  ): Promise<SeanceReunion> {
    return this.service.ouvrir(moi, numero);
  }

  @Put(':numero/ordre')
  @Roles('COORDINATEUR')
  reordonner(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(OrdrePassageSchema)) corps: OrdrePassage,
  ): Promise<SeanceReunion> {
    return this.service.reordonner(moi, numero, corps.codes);
  }

  @Patch(':numero/projets/:code')
  @HttpCode(204)
  @Roles('COORDINATEUR')
  noterProjet(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(NotesProjetSchema)) corps: NotesProjet,
  ): Promise<void> {
    return this.service.noterProjet(moi, numero, code, corps);
  }

  @Post(':numero/decisions')
  @Roles('COORDINATEUR')
  creerDecision(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(CreerDecisionSchema)) corps: CreerDecision,
  ): Promise<DecisionDetail> {
    return this.service.creerDecision(moi, numero, corps);
  }

  @Patch(':numero/decisions/:id')
  @Roles('COORDINATEUR')
  modifierDecision(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierDecisionSchema)) corps: ModifierDecision,
  ): Promise<DecisionDetail> {
    return this.service.modifierDecision(moi, numero, id, corps);
  }

  @Delete(':numero/decisions/:id')
  @HttpCode(204)
  @Roles('COORDINATEUR')
  supprimerDecision(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimerDecision(moi, numero, id);
  }

  @Post(':numero/actions')
  @Roles('COORDINATEUR')
  creerAction(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(CreerActionReunionSchema)) corps: CreerActionReunion,
  ): Promise<ActionDetail> {
    return this.service.creerAction(moi, numero, corps);
  }

  @Delete(':numero/actions/:id')
  @HttpCode(204)
  @Roles('COORDINATEUR')
  supprimerAction(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimerAction(moi, numero, id);
  }

  @Post(':numero/points-divers')
  @Roles('COORDINATEUR')
  creerPointDivers(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(CreerPointDiversSchema)) corps: CreerPointDivers,
  ): Promise<PointDiversDetail> {
    return this.service.creerPointDivers(moi, numero, corps);
  }

  @Patch(':numero/points-divers/:id')
  @Roles('COORDINATEUR')
  modifierPointDivers(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierPointDiversSchema)) corps: ModifierPointDivers,
  ): Promise<PointDiversDetail> {
    return this.service.modifierPointDivers(moi, numero, id, corps);
  }

  @Delete(':numero/points-divers/:id')
  @HttpCode(204)
  @Roles('COORDINATEUR')
  supprimerPointDivers(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.supprimerPointDivers(moi, numero, id);
  }

  @Post(':numero/cloture')
  @HttpCode(200)
  @Roles('COORDINATEUR')
  cloturer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
  ): Promise<BilanCloture> {
    return this.service.cloturer(moi, numero);
  }
}
