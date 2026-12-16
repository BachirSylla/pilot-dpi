import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { ChangerMotDePasse, Connexion, UtilisateurConnecte } from '@pilot-dpi/contrats';
import { HachageMotDePasse } from '../../commun/auth/hachage.js';
import type { ChargeJeton } from '../../commun/auth/utilisateur-requete.js';
import { nonConnecte, regleMetier, tropDeTentatives } from '../../commun/erreurs/erreurs.js';
import { Horloge } from '../../commun/temps/horloge.js';
import { versUtilisateurConnecte } from '../utilisateurs/utilisateurs.mapper.js';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service.js';
import { LimiteurConnexion } from './limiteur-connexion.js';

const MESSAGE_IDENTIFIANTS = 'Adresse e-mail ou mot de passe incorrect.';

@Injectable()
export class AuthService {
  /** Empreinte factice : le temps de réponse ne révèle pas si l'adresse existe. */
  private empreinteFactice?: Promise<string>;

  constructor(
    private readonly utilisateurs: UtilisateursService,
    private readonly hachage: HachageMotDePasse,
    private readonly jwt: JwtService,
    private readonly limiteur: LimiteurConnexion,
    private readonly horloge: Horloge,
  ) {}

  async connecter(entree: Connexion): Promise<{ jeton: string; utilisateur: UtilisateurConnecte }> {
    const cle = entree.email;
    const minutes = this.limiteur.minutesDeBlocage(cle);
    if (minutes > 0) {
      throw tropDeTentatives(
        `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`,
      );
    }

    const utilisateur = await this.utilisateurs.trouverParEmail(entree.email);
    this.empreinteFactice ??= this.hachage.hacher('mot-de-passe-factice');
    const empreinte = utilisateur?.motDePasseHash ?? (await this.empreinteFactice);
    const valide = await this.hachage.verifier(empreinte, entree.motDePasse);

    if (!utilisateur || !valide || !utilisateur.actif) {
      this.limiteur.enregistrerEchec(cle);
      throw nonConnecte(MESSAGE_IDENTIFIANTS);
    }

    this.limiteur.reinitialiser(cle);
    await this.utilisateurs.enregistrerConnexion(utilisateur.id, this.horloge.maintenant());
    const charge: ChargeJeton = { sub: utilisateur.id };
    return {
      jeton: await this.jwt.signAsync(charge),
      utilisateur: versUtilisateurConnecte(utilisateur),
    };
  }

  async changerMotDePasse(
    utilisateurId: string,
    entree: ChangerMotDePasse,
  ): Promise<UtilisateurConnecte> {
    const utilisateur = await this.utilisateurs.trouverParId(utilisateurId);
    if (!utilisateur) throw nonConnecte();
    if (!(await this.hachage.verifier(utilisateur.motDePasseHash, entree.motDePasseActuel))) {
      throw regleMetier('F9', 'Le mot de passe actuel est incorrect.', [
        { champ: 'motDePasseActuel', message: 'Le mot de passe actuel est incorrect.' },
      ]);
    }
    const empreinte = await this.hachage.hacher(entree.nouveauMotDePasse);
    return versUtilisateurConnecte(
      await this.utilisateurs.enregistrerMotDePasse(utilisateurId, empreinte),
    );
  }
}
