import { z } from 'zod';
import {
  CATEGORIES_BLOCAGE,
  STATUTS_BLOCAGE,
  type CategorieBlocage,
  type StatutBlocage,
} from './enums.js';

/**
 * Blocages (module blocages). Un blocage touche zéro, un ou plusieurs projets.
 * `transverse` est calculé : vrai dès qu'il ne touche pas exactement un projet
 * (commun à plusieurs projets, ou général).
 */

const CodeProjet = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^P\d{3,}$/, 'Code projet invalide.');

export const CreerBlocageSchema = z.object({
  libelle: z.string().trim().min(1, 'Le libellé est obligatoire.').max(200),
  description: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  categorie: z.enum(CATEGORIES_BLOCAGE).default('AUTRE'),
  /** Projets touchés ; vide pour un blocage général (coordinateur seulement) */
  projets: z.array(CodeProjet).max(100).default([]),
});
export type CreerBlocage = z.infer<typeof CreerBlocageSchema>;

export const ModifierBlocageSchema = z.object({
  libelle: z.string().trim().min(1, 'Le libellé est obligatoire.').max(200).optional(),
  description: CreerBlocageSchema.shape.description,
  categorie: z.enum(CATEGORIES_BLOCAGE).optional(),
  statut: z.enum(STATUTS_BLOCAGE).optional(),
});
export type ModifierBlocage = z.infer<typeof ModifierBlocageSchema>;

export const FiltresBlocagesSchema = z.object({
  statut: z.enum(STATUTS_BLOCAGE).optional(),
  transverse: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type FiltresBlocages = z.infer<typeof FiltresBlocagesSchema>;

export interface BlocageDetail {
  id: string;
  libelle: string;
  description: string | null;
  categorie: CategorieBlocage;
  transverse: boolean;
  statut: StatutBlocage;
  dateOuverture: string;
  dateResolution: string | null;
  projets: { code: string; nom: string }[];
}
