import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { CodeErreur, ReponseErreur } from '@pilot-dpi/contrats';
import type { Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { ErreurApi } from './erreurs.js';

const CODES_HTTP: Record<number, CodeErreur> = {
  400: 'ENTREE_INVALIDE',
  401: 'NON_CONNECTE',
  403: 'ACCES_REFUSE',
  404: 'INTROUVABLE',
  409: 'CONFLIT',
  413: 'ENTREE_INVALIDE',
  422: 'REGLE_METIER',
  429: 'TROP_DE_TENTATIVES',
};

/** Contraintes CHECK de la base → règle métier correspondante. */
const REGLES_CONTRAINTES: Record<string, { regle: string; message: string }> = {
  ck_projets_termine_a_100: {
    regle: 'RG-01',
    message: 'Un projet terminé doit être à 100 % d’avancement.',
  },
  ck_projets_avancement_borne: {
    regle: 'RG-02',
    message: "L'avancement doit être un nombre entier entre 0 et 100.",
  },
  ck_projets_dates: {
    regle: 'RG-03',
    message: 'La date de fin prévue ne peut pas être antérieure à la date de début.',
  },
  ck_jalons_dates: {
    regle: 'RG-03',
    message: 'La date de fin prévue d’un jalon ne peut pas être antérieure à sa date de début.',
  },
  ux_projet_responsables_un_principal: {
    regle: 'RG-04',
    message: 'Un projet ne peut avoir qu’un seul responsable principal.',
  },
};

/** Transforme toute erreur en réponse au format unique, sans divulguer de détail interne. */
@Catch()
export class FiltreErreurs implements ExceptionFilter {
  private readonly journal = new Logger('Erreurs');

  catch(exception: unknown, hote: ArgumentsHost): void {
    const reponse = hote.switchToHttp().getResponse<Response>();
    const corps = this.convertir(exception);
    if (corps.statut >= 500) {
      this.journal.error(exception instanceof Error ? exception.stack : String(exception));
    }
    reponse.status(corps.statut).json(corps);
  }

  convertir(exception: unknown): ReponseErreur {
    if (exception instanceof ErreurApi) return exception.reponse;

    if (exception instanceof HttpException) {
      const statut = exception.getStatus();
      const brut = exception.getResponse();
      const message =
        typeof brut === 'string'
          ? brut
          : typeof brut === 'object' && brut && 'message' in brut
            ? String((brut as { message: unknown }).message)
            : exception.message;
      return { statut, code: CODES_HTTP[statut] ?? 'ERREUR_INTERNE', message };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const texte = `${exception.message} ${JSON.stringify(exception.meta ?? {})}`;
      const contrainte = Object.keys(REGLES_CONTRAINTES).find((nom) => texte.includes(nom));
      if (contrainte) {
        const { regle, message } = REGLES_CONTRAINTES[contrainte]!;
        return { statut: 422, code: 'REGLE_METIER', regle, message };
      }
      if (exception.code === 'P2002') {
        return { statut: 409, code: 'CONFLIT', message: 'Cette valeur existe déjà.' };
      }
      if (exception.code === 'P2025') {
        return { statut: 404, code: 'INTROUVABLE', message: 'Élément introuvable.' };
      }
    }

    return {
      statut: 500,
      code: 'ERREUR_INTERNE',
      message:
        'Une erreur inattendue est survenue. Réessayez ; si elle persiste, prévenez le support.',
    };
  }
}
