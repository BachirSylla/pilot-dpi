import { z } from 'zod';
import {
  NIVEAUX_RISQUE,
  STATUTS_JALON,
  STATUTS_RISQUE,
  type NiveauRisque,
  type StatutJalon,
  type StatutRisque,
} from './enums.js';

/** Jalons et risques d'un projet (module projets). */

const DateIso = z.iso.date('Date invalide (format attendu : AAAA-MM-JJ).');
const texteFacultatif = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

// --- Jalons ------------------------------------------------------------------

const ChampsJalon = z.object({
  libelle: z.string().trim().min(1, 'Le libellé est obligatoire.').max(200),
  dateDebut: DateIso.nullable().optional(),
  dateFinPrevue: DateIso,
  statut: z.enum(STATUTS_JALON).default('A_VENIR'),
  ordre: z.number().int().min(0).max(1000).optional(),
});

const reglesJalon = <T extends { dateDebut?: string | null; dateFinPrevue?: string }>(
  j: T,
  ctx: z.RefinementCtx,
) => {
  if (j.dateDebut && j.dateFinPrevue && j.dateFinPrevue < j.dateDebut) {
    ctx.addIssue({
      code: 'custom',
      path: ['dateFinPrevue'],
      message: 'La date de fin prévue ne peut pas être antérieure à la date de début.',
    });
  }
};

export const CreerJalonSchema = ChampsJalon.superRefine(reglesJalon);
export type CreerJalon = z.infer<typeof CreerJalonSchema>;

export const ModifierJalonSchema = ChampsJalon.partial()
  .extend({ dateFinReelle: DateIso.nullable().optional() })
  .superRefine(reglesJalon);
export type ModifierJalon = z.infer<typeof ModifierJalonSchema>;

export interface JalonDetail {
  id: string;
  libelle: string;
  ordre: number;
  statut: StatutJalon;
  dateDebut: string | null;
  dateFinPrevue: string;
  dateFinReelle: string | null;
}

// --- Risques -----------------------------------------------------------------

export const CreerRisqueSchema = z.object({
  libelle: z.string().trim().min(1, 'Le libellé est obligatoire.').max(200),
  description: texteFacultatif(2000),
  niveau: z.enum(NIVEAUX_RISQUE).default('MOYEN'),
  planTraitement: texteFacultatif(2000),
});
export type CreerRisque = z.infer<typeof CreerRisqueSchema>;

export const ModifierRisqueSchema = CreerRisqueSchema.partial().extend({
  statut: z.enum(STATUTS_RISQUE).optional(),
});
export type ModifierRisque = z.infer<typeof ModifierRisqueSchema>;

export interface RisqueDetail {
  id: string;
  libelle: string;
  description: string | null;
  niveau: NiveauRisque;
  statut: StatutRisque;
  planTraitement: string | null;
  dateIdentification: string;
  dateCloture: string | null;
}
