import type { StatutAction } from '@pilot-dpi/contrats';

/** Événements émis par le module actions (docs/05-architecture.md), écoutés par les alertes. */

export const EVENEMENT_ACTION_CREEE = 'action.creee';
export const EVENEMENT_ACTION_STATUT_CHANGE = 'action.statut-change';

export interface ActionCreee {
  actionId: string;
}

export interface ActionStatutChange {
  actionId: string;
  ancien: StatutAction;
  nouveau: StatutAction;
}
