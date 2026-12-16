import { Body, Controller, Get, Header, Param, ParseIntPipe, Post, Put, Res } from '@nestjs/common';
import {
  type CompteRenduDetail,
  type ModifierCompteRendu,
  ModifierCompteRenduSchema,
} from '@pilot-dpi/contrats';
import type { Response } from 'express';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ComptesRendusService } from './comptes-rendus.service.js';

/** Compte rendu d'une réunion clôturée (F4). */
@Controller('reunions/:numero/compte-rendu')
export class ComptesRendusController {
  constructor(private readonly comptesRendus: ComptesRendusService) {}

  @Get()
  lire(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
  ): Promise<CompteRenduDetail> {
    return this.comptesRendus.lire(moi, numero);
  }

  /** Aperçu : le même gabarit que le PDF, affiché dans un cadre isolé. */
  @Get('apercu')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data: 'self'",
  )
  apercu(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
  ): Promise<string> {
    return this.comptesRendus.html(moi, numero);
  }

  @Get('pdf')
  async pdf(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Res() reponse: Response,
  ): Promise<void> {
    const { nom, contenu } = await this.comptesRendus.pdf(moi, numero);
    reponse
      .status(200)
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nom}"`,
        'Content-Length': String(contenu.length),
      })
      .end(contenu);
  }

  @Put()
  @Roles('COORDINATEUR')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
    @Body(new ZodValidationPipe(ModifierCompteRenduSchema)) corps: ModifierCompteRendu,
  ): Promise<CompteRenduDetail> {
    return this.comptesRendus.modifier(moi, numero, corps.contenu);
  }

  @Post('diffusion')
  @Roles('COORDINATEUR')
  diffuser(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('numero', ParseIntPipe) numero: number,
  ): Promise<CompteRenduDetail> {
    return this.comptesRendus.diffuser(moi, numero);
  }
}
