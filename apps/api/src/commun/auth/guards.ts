import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@pilot-dpi/contrats';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { accesRefuse, entreeInvalide, nonConnecte } from '../erreurs/erreurs.js';
import { CLE_MOT_DE_PASSE_PROVISOIRE, CLE_PUBLIC, CLE_ROLES } from './decorateurs.js';
import {
  type ChargeJeton,
  NOM_COOKIE_SESSION,
  type UtilisateurRequete,
} from './utilisateur-requete.js';

type RequeteAuth = Request & { utilisateur?: UtilisateurRequete };

const METHODES_LECTURE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Protection CSRF, en complément du cookie SameSite=Lax : toute requête qui modifie
 * des données doit porter l'en-tête X-Requested-With (qu'un formulaire tiers ne peut pas poser).
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(contexte: ExecutionContext): boolean {
    const requete = contexte.switchToHttp().getRequest<Request>();
    if (METHODES_LECTURE.has(requete.method)) return true;
    if (!requete.get('x-requested-with')) {
      throw entreeInvalide('En-tête X-Requested-With manquant.');
    }
    return true;
  }
}

/** Vérifie le jeton du cookie de session et charge l'utilisateur (actif) à chaque requête. */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const cibles = [contexte.getHandler(), contexte.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CLE_PUBLIC, cibles)) return true;

    const requete = contexte.switchToHttp().getRequest<RequeteAuth>();
    const jeton: unknown = requete.cookies?.[NOM_COOKIE_SESSION];
    if (typeof jeton !== 'string' || !jeton) throw nonConnecte();

    let charge: ChargeJeton;
    try {
      charge = await this.jwt.verifyAsync<ChargeJeton>(jeton);
    } catch {
      throw nonConnecte('Votre session a expiré. Reconnectez-vous.');
    }

    const utilisateur = await this.prisma.utilisateur.findUnique({
      where: { id: charge.sub },
      select: {
        id: true,
        prenom: true,
        nom: true,
        email: true,
        role: true,
        actif: true,
        doitChangerMotDePasse: true,
      },
    });
    if (!utilisateur?.actif) throw nonConnecte();

    if (
      utilisateur.doitChangerMotDePasse &&
      !this.reflector.getAllAndOverride<boolean>(CLE_MOT_DE_PASSE_PROVISOIRE, cibles)
    ) {
      throw accesRefuse('Choisissez votre mot de passe avant de continuer.');
    }

    requete.utilisateur = {
      id: utilisateur.id,
      prenom: utilisateur.prenom,
      nom: utilisateur.nom,
      email: utilisateur.email,
      role: utilisateur.role,
      doitChangerMotDePasse: utilisateur.doitChangerMotDePasse,
    };
    return true;
  }
}

/** Contrôle le rôle déclaré par @Roles(). La propriété (« ses » projets) se vérifie dans les services. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(CLE_ROLES, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!roles?.length) return true;
    const { utilisateur } = contexte.switchToHttp().getRequest<RequeteAuth>();
    if (!utilisateur || !roles.includes(utilisateur.role)) throw accesRefuse();
    return true;
  }
}
