import { Body, Controller, HttpCode, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  type ApercuImport,
  type DecisionsImport,
  DecisionsImportFormulaireSchema,
  type ResultatImport,
} from '@pilot-dpi/contrats';
import { Roles, UtilisateurCourant } from '../../commun/auth/decorateurs.js';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { entreeInvalide } from '../../commun/erreurs/erreurs.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { ImportService } from './import.service.js';

const TAILLE_MAX = 5 * 1024 * 1024;
const OPTIONS_FICHIER = { limits: { fileSize: TAILLE_MAX, files: 1 } };

function verifierFichier(fichier: Express.Multer.File | undefined): Buffer {
  if (!fichier) throw entreeInvalide('Joignez le fichier Excel (champ « fichier »).');
  if (!fichier.originalname.toLowerCase().endsWith('.xlsx')) {
    throw entreeInvalide('Seuls les fichiers Excel .xlsx sont acceptés.');
  }
  return fichier.buffer;
}

@Controller('import/projets')
@Roles('COORDINATEUR')
export class ImportController {
  constructor(private readonly service: ImportService) {}

  /** Étape 1 : aperçu. Rien n'est écrit. */
  @Post('apercu')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('fichier', OPTIONS_FICHIER))
  apercu(@UploadedFile() fichier: Express.Multer.File | undefined): Promise<ApercuImport> {
    return this.service.apercu(verifierFichier(fichier));
  }

  /** Étape 2 : confirmation, avec les choix du coordinateur pour les responsables inconnus. */
  @Post('confirmer')
  @UseInterceptors(FileInterceptor('fichier', OPTIONS_FICHIER))
  confirmer(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @UploadedFile() fichier: Express.Multer.File | undefined,
    @Body('decisions', new ZodValidationPipe(DecisionsImportFormulaireSchema))
    decisions: DecisionsImport,
  ): Promise<ResultatImport> {
    return this.service.confirmer(moi.id, verifierFichier(fichier), decisions);
  }
}
