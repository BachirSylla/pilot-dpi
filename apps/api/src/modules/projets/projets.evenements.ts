/** Événements émis par le module projets (docs/05-architecture.md). */

export const EVENEMENT_PROJET_MIS_A_JOUR = 'projet.mis-a-jour';

export interface ProjetMisAJour {
  projetId: string;
  code: string;
}
