import { HttpException } from '@nestjs/common';
import type { CodeErreur, ReponseErreur } from '@pilot-dpi/contrats';

/** Erreur de l'API au format unique (docs/05-architecture.md). */
export class ErreurApi extends HttpException {
  constructor(reponse: ReponseErreur) {
    super(reponse, reponse.statut);
  }

  get reponse(): ReponseErreur {
    return this.getResponse() as ReponseErreur;
  }
}

type Details = ReponseErreur['details'];

const erreur = (statut: number, code: CodeErreur, message: string, details?: Details) =>
  new ErreurApi({ statut, code, message, ...(details ? { details } : {}) });

export const entreeInvalide = (message: string, details?: Details) =>
  erreur(400, 'ENTREE_INVALIDE', message, details);
export const nonConnecte = (message = 'Connectez-vous pour continuer.') =>
  erreur(401, 'NON_CONNECTE', message);
export const accesRefuse = (message = "Vous n'avez pas les droits pour cette action.") =>
  erreur(403, 'ACCES_REFUSE', message);
export const introuvable = (message: string) => erreur(404, 'INTROUVABLE', message);
export const conflit = (message: string, details?: Details) =>
  erreur(409, 'CONFLIT', message, details);
export const tropDeTentatives = (message: string) => erreur(429, 'TROP_DE_TENTATIVES', message);

/** Règle métier non respectée (422), avec l'identifiant de la règle (RG-xx). */
export const regleMetier = (regle: string, message: string, details?: Details) =>
  new ErreurApi({
    statut: 422,
    code: 'REGLE_METIER',
    regle,
    message,
    ...(details ? { details } : {}),
  });
