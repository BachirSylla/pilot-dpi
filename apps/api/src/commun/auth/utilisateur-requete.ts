import type { Role } from '@pilot-dpi/contrats';

/** Ce que les guards attachent à la requête. */
export interface UtilisateurRequete {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: Role;
  doitChangerMotDePasse: boolean;
}

export const NOM_COOKIE_SESSION = 'pilot_session';

export interface ChargeJeton {
  sub: string;
}
