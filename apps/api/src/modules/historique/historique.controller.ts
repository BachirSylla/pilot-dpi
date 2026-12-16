import { Controller, Get, Param } from '@nestjs/common';
import type { HistoriqueProjet } from '@pilot-dpi/contrats';
import { UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { HistoriqueService } from './historique.service.js';

@Controller('projets/:code/historique')
export class HistoriqueController {
  constructor(private readonly service: HistoriqueService) {}

  @Get()
  duProjet(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('code') code: string,
  ): Promise<HistoriqueProjet> {
    return this.service.duProjet(code, moi.role);
  }
}
