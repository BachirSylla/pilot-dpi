import type { Role } from './enums.js';

/**
 * Matrice des droits (docs/04-regles-metier.md §2), pour l'affichage côté web.
 * L'API reste juge : elle applique ses propres guards.
 */
export type Permission =
  | 'voirBudget'
  | 'creerProjet'
  | 'modifierInformationsProjet'
  | 'gererResponsablesProjet'
  | 'importerProjets'
  | 'gererUtilisateurs'
  | 'gererClients'
  | 'gererParametres'
  | 'administrer'
  | 'animerReunion'
  | 'voirToutesLesActions'
  | 'gererComptesRendus'
  | 'ignorerAlertes';

const DROITS: Record<Permission, readonly Role[]> = {
  voirBudget: ['COORDINATEUR'],
  creerProjet: ['COORDINATEUR'],
  modifierInformationsProjet: ['COORDINATEUR'],
  gererResponsablesProjet: ['COORDINATEUR'],
  importerProjets: ['COORDINATEUR'],
  gererUtilisateurs: ['COORDINATEUR'],
  gererClients: ['COORDINATEUR'],
  gererParametres: ['COORDINATEUR'],
  administrer: ['COORDINATEUR'],
  /** Planifier, ouvrir, animer, clôturer ; créer décisions et actions en séance */
  animerReunion: ['COORDINATEUR'],
  voirToutesLesActions: ['COORDINATEUR'],
  /** Relire, corriger, diffuser un compte rendu ; voir les brouillons */
  gererComptesRendus: ['COORDINATEUR'],
  ignorerAlertes: ['COORDINATEUR'],
};

export function peut(role: Role, permission: Permission): boolean {
  return DROITS[permission].includes(role);
}

/**
 * Mettre à jour un projet (avancement, météo, statut, jalons, risques, blocages) :
 * le coordinateur pour tous, un responsable pour les siens (principal ou co-responsable),
 * jamais un membre. Partagé : l'API l'applique, le web s'en sert pour l'affichage.
 */
export function peutMettreAJourProjet(
  utilisateur: { id: string; role: Role },
  responsableIds: readonly string[],
): boolean {
  if (utilisateur.role === 'COORDINATEUR') return true;
  if (utilisateur.role === 'RESPONSABLE') return responsableIds.includes(utilisateur.id);
  return false;
}
