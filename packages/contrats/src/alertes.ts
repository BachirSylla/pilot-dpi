import { z } from 'zod';
import {
  NIVEAUX_ALERTE,
  STATUTS_ALERTE,
  TYPES_ALERTE,
  type Meteo,
  type NiveauAlerte,
  type StatutAlerte,
  type TypeAlerte,
} from './enums.js';

/** Une action en retard devient critique au-delà de ce nombre de jours (docs/04 §4). */
export const JOURS_RETARD_ACTION_CRITIQUE = 7;

export interface AlerteResume {
  id: string;
  type: TypeAlerte;
  niveau: NiveauAlerte;
  statut: StatutAlerte;
  message: string;
  detecteeAt: string;
  critiqueAt: string | null;
  resolueAt: string | null;
  projet: { code: string; nom: string; meteo: Meteo | null } | null;
  action: { id: string; libelle: string; responsable: string; echeance: string } | null;
  /** Renseignés quand le coordinateur a ignoré l'alerte */
  motif: string | null;
  ignoreeAt: string | null;
  ignoreePar: string | null;
}

export const FiltresAlertesSchema = z.object({
  statut: z.enum(STATUTS_ALERTE).default('ACTIVE'),
  niveau: z.enum(NIVEAUX_ALERTE).optional(),
  type: z.enum(TYPES_ALERTE).optional(),
  /** Code du projet (P001) */
  projet: z.string().trim().toUpperCase().optional(),
});
export type FiltresAlertes = z.input<typeof FiltresAlertesSchema>;

export interface ListeAlertes {
  compteurs: { actives: number; critiques: number; ignorees: number };
  /** Gravité d'abord, puis les plus anciennes */
  alertes: AlerteResume[];
}

export const IgnorerAlerteSchema = z.object({
  motif: z
    .string()
    .trim()
    .min(3, 'Indiquez pourquoi cette alerte peut être ignorée.')
    .max(500, '500 caractères au plus.'),
});
export type IgnorerAlerte = z.infer<typeof IgnorerAlerteSchema>;

/** Résultat d'un calcul des alertes (tâche horaire ou recalcul demandé). */
export interface BilanCalculAlertes {
  creees: number;
  resolues: number;
  modifiees: number;
  actives: number;
}
