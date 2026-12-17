import { Controller, Get } from '@nestjs/common';
import type { TableauDeBord } from '@pilot-dpi/contrats';
import { UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { TableauDeBordService } from './tableau-de-bord.service.js';

/** Tableau de bord (F6) : tous les rôles ; le budget seulement pour le coordinateur. */
@Controller('tableau-de-bord')
export class TableauDeBordController {
  constructor(private readonly tableau: TableauDeBordService) {}

  @Get()
  lire(@UtilisateurCourant() moi: UtilisateurRequete): Promise<TableauDeBord> {
    return this.tableau.lire(moi);
  }
}
