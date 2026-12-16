import { z } from 'zod';

/** Clés connues, créées par la migration `contraintes_et_historique`. */
export const CLES_PARAMETRE = [
  'RAPPEL_JOURS_AVANT_REUNION',
  'SEUIL_STAGNATION_REUNIONS',
  'SEUIL_BLOCAGE_FIN_POURCENT',
  'SEUIL_BLOCAGE_FIN_JOURS',
  'RELANCE_ACTION_JOURS_AVANT',
] as const;
export const CleParametreSchema = z.enum(CLES_PARAMETRE);
export type CleParametre = z.infer<typeof CleParametreSchema>;

/** Tous les paramètres actuels sont des entiers positifs. */
export const ModifierParametreSchema = z.object({
  valeur: z.coerce.number().int().min(0).max(1000).transform(String),
});
export type ModifierParametre = z.infer<typeof ModifierParametreSchema>;

export interface ParametreResume {
  cle: string;
  valeur: string;
  description: string | null;
}
