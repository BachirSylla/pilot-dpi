import { z } from 'zod';

/** Codes d'erreur de l'API (format unique, voir docs/05-architecture.md). */
export const CODES_ERREUR = [
  'ENTREE_INVALIDE',
  'NON_CONNECTE',
  'ACCES_REFUSE',
  'INTROUVABLE',
  'CONFLIT',
  'REGLE_METIER',
  'TROP_DE_TENTATIVES',
  'ERREUR_INTERNE',
] as const;
export type CodeErreur = (typeof CODES_ERREUR)[number];

export const ReponseErreurSchema = z.object({
  statut: z.number().int(),
  code: z.enum(CODES_ERREUR),
  regle: z.string().optional(),
  message: z.string(),
  details: z.array(z.object({ champ: z.string(), message: z.string() })).optional(),
});
export type ReponseErreur = z.infer<typeof ReponseErreurSchema>;
