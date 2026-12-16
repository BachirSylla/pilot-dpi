import { z } from 'zod';
import { STATUTS_ACTION, type StatutAction } from './enums.js';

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

export const estActionOuverte = (statut: StatutAction): boolean =>
  STATUTS_ACTION_OUVERTE.includes(statut);

export interface ActionResume {
  id: string;
  libelle: string;
  statut: StatutAction;
  echeance: string;
  responsable: { id: string; prenom: string; nom: string };
}

/** Action avec son contexte : projet, réunion d'origine, décision (F5, « Mes actions »). */
export interface ActionDetail extends ActionResume {
  description: string | null;
  commentaire: string | null;
  dateRealisation: string | null;
  projet: { code: string; nom: string } | null;
  reunionOrigine: { numero: number; date: string } | null;
  decisionId: string | null;
  /** Ouverte et échéance dépassée (jour à Dakar) */
  enRetard: boolean;
  createdAt: string;
}

/**
 * Changement de statut ou d'échéance (F5). RG-27 : `ANNULEE` exige un commentaire ;
 * `FAITE` enregistre la date de réalisation (côté API).
 */
export const ModifierActionSchema = z
  .object({
    statut: z.enum(STATUTS_ACTION).optional(),
    commentaire: z
      .string()
      .trim()
      .max(1000)
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .optional(),
    echeance: DateIso.optional(),
    libelle: z.string().trim().min(1, 'Décrivez l’action.').max(300).optional(),
    responsableId: z.uuid('Choisissez le responsable de l’action.').optional(),
  })
  .refine((a) => a.statut !== 'ANNULEE' || !!a.commentaire, {
    message: 'Expliquez pourquoi l’action est annulée.',
    path: ['commentaire'],
  });
export type ModifierAction = z.infer<typeof ModifierActionSchema>;

export const FiltresActionsSchema = z.object({
  /** `moi` : les actions de l'utilisateur connecté */
  responsable: z.union([z.literal('moi'), z.uuid()]).optional(),
  statut: z.enum(['ouvertes', ...STATUTS_ACTION]).optional(),
  projet: z.string().trim().toUpperCase().optional(),
  reunion: z.coerce.number().int().positive().optional(),
});
export type FiltresActions = z.infer<typeof FiltresActionsSchema>;
