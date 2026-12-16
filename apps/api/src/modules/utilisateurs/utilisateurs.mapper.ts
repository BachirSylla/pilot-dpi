import type { UtilisateurConnecte, UtilisateurResume } from '@pilot-dpi/contrats';
import type { Utilisateur } from '../../generated/prisma/client.js';

export function versUtilisateurResume(u: Utilisateur): UtilisateurResume {
  return {
    id: u.id,
    prenom: u.prenom,
    nom: u.nom,
    email: u.email,
    role: u.role,
    actif: u.actif,
    telephone: u.telephone,
    derniereConnexion: u.derniereConnexion?.toISOString() ?? null,
  };
}

export function versUtilisateurConnecte(
  u: Pick<Utilisateur, 'id' | 'prenom' | 'nom' | 'email' | 'role' | 'doitChangerMotDePasse'>,
): UtilisateurConnecte {
  return {
    id: u.id,
    prenom: u.prenom,
    nom: u.nom,
    email: u.email,
    role: u.role,
    doitChangerMotDePasse: u.doitChangerMotDePasse,
  };
}
