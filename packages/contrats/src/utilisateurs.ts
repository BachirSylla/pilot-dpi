import { z } from 'zod';
import { MotDePasseSchema } from './auth.js';
import { RoleSchema, type Role } from './enums.js';

const nomSchema = z.string().trim().min(1, 'Champ obligatoire.').max(100);

export const CreerUtilisateurSchema = z.object({
  prenom: nomSchema,
  nom: nomSchema,
  email: z.email('Adresse e-mail invalide.').trim().toLowerCase(),
  role: RoleSchema.default('MEMBRE'),
  telephone: z.string().trim().max(30).optional(),
  motDePasseTemporaire: MotDePasseSchema,
});
export type CreerUtilisateur = z.infer<typeof CreerUtilisateurSchema>;

export const ModifierUtilisateurSchema = z
  .object({
    prenom: nomSchema,
    nom: nomSchema,
    role: RoleSchema,
    telephone: z.string().trim().max(30).nullable(),
    actif: z.boolean(),
  })
  .partial();
export type ModifierUtilisateur = z.infer<typeof ModifierUtilisateurSchema>;

export const ReinitialiserMotDePasseSchema = z.object({
  motDePasseTemporaire: MotDePasseSchema,
});
export type ReinitialiserMotDePasse = z.infer<typeof ReinitialiserMotDePasseSchema>;

export interface UtilisateurResume {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: Role;
  actif: boolean;
  telephone: string | null;
  derniereConnexion: string | null;
}
