import type { Meteo, Priorite, Role, StatutProjet } from './enums.js';

/** Libellés d'interface : les mêmes à l'écran, dans le PDF et dans les e-mails. */

export const LIBELLES_ROLE: Record<Role, string> = {
  COORDINATEUR: 'Coordinateur',
  RESPONSABLE: 'Responsable',
  MEMBRE: 'Membre',
};

export const LIBELLES_STATUT_PROJET: Record<StatutProjet, string> = {
  NON_DEMARRE: 'Non démarré',
  EN_COURS: 'En cours',
  EN_MAINTENANCE: 'En maintenance',
  SUSPENDU: 'Suspendu',
  TERMINE: 'Terminé',
};

export const LIBELLES_METEO: Record<Meteo, string> = {
  VERT: 'Vert',
  ORANGE: 'Orange',
  ROUGE: 'Rouge',
};

export const LIBELLES_PRIORITE: Record<Priorite, string> = {
  HAUTE: 'Haute',
  MOYENNE: 'Moyenne',
  BASSE: 'Basse',
};
