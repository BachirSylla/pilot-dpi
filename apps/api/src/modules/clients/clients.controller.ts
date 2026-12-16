import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  type ClientResume,
  type CreerClient,
  CreerClientSchema,
  type ModifierClient,
  ModifierClientSchema,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ClientsService } from './clients.service.js';

@Controller('clients')
export class ClientsController {
  constructor(private readonly service: ClientsService) {}

  @Get()
  lister(): Promise<ClientResume[]> {
    return this.service.lister();
  }

  @Post()
  @Roles('COORDINATEUR')
  creer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(CreerClientSchema)) corps: CreerClient,
  ): Promise<ClientResume> {
    return this.service.creer(moi.id, corps);
  }

  @Patch(':id')
  @Roles('COORDINATEUR')
  modifier(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModifierClientSchema)) corps: ModifierClient,
  ): Promise<ClientResume> {
    return this.service.modifier(moi.id, id, corps);
  }
}
