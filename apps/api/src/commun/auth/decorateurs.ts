import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@pilot-dpi/contrats';
import type { Request } from 'express';
import type { UtilisateurRequete } from './utilisateur-requete.js';

export const CLE_PUBLIC = 'public';
export const CLE_ROLES = 'roles';
export const CLE_MOT_DE_PASSE_PROVISOIRE = 'motDePasseProvisoireAutorise';

/** Route accessible sans être connecté. */
export const Public = () => SetMetadata(CLE_PUBLIC, true);

/** Rôles autorisés sur la route (contrôlés par RolesGuard). */
export const Roles = (...roles: Role[]) => SetMetadata(CLE_ROLES, roles);

/** Route accessible avant d'avoir remplacé le mot de passe temporaire. */
export const MotDePasseProvisoireAutorise = () => SetMetadata(CLE_MOT_DE_PASSE_PROVISOIRE, true);

/** Utilisateur connecté, chargé par JwtGuard. */
export const UtilisateurCourant = createParamDecorator(
  (_donnees: unknown, contexte: ExecutionContext): UtilisateurRequete => {
    const requete = contexte
      .switchToHttp()
      .getRequest<Request & { utilisateur?: UtilisateurRequete }>();
    if (!requete.utilisateur) throw new Error('UtilisateurCourant utilisé sur une route publique');
    return requete.utilisateur;
  },
);
