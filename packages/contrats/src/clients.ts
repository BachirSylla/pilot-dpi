import { z } from 'zod';

export const CreerClientSchema = z.object({
  nom: z.string().trim().min(1, 'Champ obligatoire.').max(150),
  sigle: z.string().trim().max(30).optional(),
  secteur: z.string().trim().max(100).optional(),
});
export type CreerClient = z.infer<typeof CreerClientSchema>;

export const ModifierClientSchema = CreerClientSchema.extend({ actif: z.boolean() }).partial();
export type ModifierClient = z.infer<typeof ModifierClientSchema>;

export interface ClientResume {
  id: string;
  nom: string;
  sigle: string | null;
  secteur: string | null;
  actif: boolean;
}
