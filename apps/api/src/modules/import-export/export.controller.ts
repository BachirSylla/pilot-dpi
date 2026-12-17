import { Controller, Get, Query, Res } from '@nestjs/common';
import { type FiltresProjets, FiltresProjetsSchema } from '@pilot-dpi/contrats';
import type { Response } from 'express';
import { UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ExportService, nomFichierExport } from './export.service.js';

/** Export Excel de la liste des projets (F10) : tous les rôles, filtres de la liste. */
@Controller('export')
export class ExportController {
  constructor(
    private readonly service: ExportService,
    private readonly horloge: Horloge,
  ) {}

  @Get('projets')
  async projets(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Query(new ZodValidationPipe(FiltresProjetsSchema)) filtres: FiltresProjets,
    @Res() reponse: Response,
  ): Promise<void> {
    const maintenant = this.horloge.maintenant();
    const aujourdhui = dateDuJour(maintenant);
    const contenu = await this.service.projetsXlsx(filtres, moi.role, maintenant, aujourdhui);
    reponse
      .status(200)
      .set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomFichierExport(aujourdhui)}"`,
        'Content-Length': String(contenu.length),
      })
      .end(contenu);
  }
}
