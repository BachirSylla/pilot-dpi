import type { Role } from './enums.js';

/**
 * Matrice des droits (docs/04-regles-metier.md §2), pour l'affichage côté web.
 * L'API reste juge : elle applique ses propres guards.
 */
export type Permission =
  | 'voirBudget'
  | 'creerProjet'
  | 'importerProjets'
  | 'gererUtilisateurs'
  | 'gererClients'
  | 'gererParametres'
  | 'administrer';

const DROITS: Record<Permission, readonly Role[]> = {
  voirBudget: ['COORDINATEUR'],
  creerProjet: ['COORDINATEUR'],
  importerProjets: ['COORDINATEUR'],
  gererUtilisateurs: ['COORDINATEUR'],
  gererClients: ['COORDINATEUR'],
  gererParametres: ['COORDINATEUR'],
  administrer: ['COORDINATEUR'],
};

export function peut(role: Role, permission: Permission): boolean {
  return DROITS[permission].includes(role);
}
