import { z } from 'zod';
import type { StatutAction } from './enums.js';

const DateIso = z.iso.date('Date invalide (format attendu : AAAA-MM-JJ).');

/**
 * Action créée hors réunion, depuis la fiche d'un projet : c'est le cas de RG-07
 * (« passer au rouge propose de créer l'action sur place »).
 */
export const NouvelleActionSchema = z.object({
  libelle: z.string().trim().min(1, 'Décrivez l’action.').max(300),
  responsableId: z.uuid('Choisissez le responsable de l’action.'),
  echeance: DateIso,
});
export type NouvelleAction = z.infer<typeof NouvelleActionSchema>;

/** Statuts d'une action non soldée (RG-07, RG-26). */
export const STATUTS_ACTION_OUVERTE: readonly StatutAction[] = ['A_FAIRE', 'EN_COURS'];

export interface ActionResume {
  id: string;
  libelle: string;
  statut: StatutAction;
  echeance: string;
  responsable: { id: string; prenom: string; nom: string };
}
