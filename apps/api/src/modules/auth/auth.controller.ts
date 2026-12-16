import { Body, Controller, Get, HttpCode, Inject, Post, Res } from '@nestjs/common';
import {
  type ChangerMotDePasse,
  ChangerMotDePasseSchema,
  type Connexion,
  ConnexionSchema,
  type UtilisateurConnecte,
} from '@pilot-dpi/contrats';
import type { CookieOptions, Response } from 'express';
import { CONFIGURATION, type Configuration, dureeEnMs } from '../../config/configuration.js';
import {
  MotDePasseProvisoireAutorise,
  Public,
  UtilisateurCourant,
} from '../../commun/auth/decorateurs.js';
import {
  NOM_COOKIE_SESSION,
  type UtilisateurRequete,
} from '../../commun/auth/utilisateur-requete.js';
import { ZodValidationPipe } from '../../commun/validation/zod-validation.pipe.js';
import { versUtilisateurConnecte } from '../utilisateurs/utilisateurs.mapper.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly service: AuthService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  private optionsCookie(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.NODE_ENV === 'production',
      path: '/',
    };
  }

  @Public()
  @Post('connexion')
  @HttpCode(200)
  async connecter(
    @Body(new ZodValidationPipe(ConnexionSchema)) corps: Connexion,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<UtilisateurConnecte> {
    const { jeton, utilisateur } = await this.service.connecter(corps);
    reponse.cookie(NOM_COOKIE_SESSION, jeton, {
      ...this.optionsCookie(),
      maxAge: dureeEnMs(this.config.JWT_DUREE),
    });
    return utilisateur;
  }

  @Public()
  @Post('deconnexion')
  @HttpCode(204)
  deconnecter(@Res({ passthrough: true }) reponse: Response): void {
    reponse.clearCookie(NOM_COOKIE_SESSION, this.optionsCookie());
  }

  @Get('moi')
  @MotDePasseProvisoireAutorise()
  moi(@UtilisateurCourant() moi: UtilisateurRequete): UtilisateurConnecte {
    return versUtilisateurConnecte(moi);
  }

  @Post('mot-de-passe')
  @HttpCode(200)
  @MotDePasseProvisoireAutorise()
  changerMotDePasse(
    @UtilisateurCourant() moi: UtilisateurRequete,
    @Body(new ZodValidationPipe(ChangerMotDePasseSchema)) corps: ChangerMotDePasse,
  ): Promise<UtilisateurConnecte> {
    return this.service.changerMotDePasse(moi.id, corps);
  }
}
