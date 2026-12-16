/** Événements émis par le module reunions (docs/05-architecture.md). */

/** Écouté par les notifications (invitation, étape 4). */
export const EVENEMENT_REUNION_PLANIFIEE = 'reunion.planifiee';
/** Écouté par les comptes rendus (brouillon) et les alertes (recalcul), étapes 4 et 5. */
export const EVENEMENT_REUNION_CLOTUREE = 'reunion.cloturee';

export interface ReunionPlanifiee {
  reunionId: string;
  numero: number;
}

export interface ReunionCloturee {
  reunionId: string;
  numero: number;
}
