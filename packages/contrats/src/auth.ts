import { z } from 'zod';
import { RoleSchema } from './enums.js';

/** Longueur minimale d'un mot de passe (F9). */
export const LONGUEUR_MIN_MOT_DE_PASSE = 10;

export const MotDePasseSchema = z
  .string()
  .min(
    LONGUEUR_MIN_MOT_DE_PASSE,
    `Le mot de passe doit contenir au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`,
  )
  .max(200, 'Le mot de passe est trop long.');

export const ConnexionSchema = z.object({
  email: z.email('Adresse e-mail invalide.').trim().toLowerCase(),
  motDePasse: z.string().min(1, 'Saisissez votre mot de passe.').max(200),
});
export type Connexion = z.infer<typeof ConnexionSchema>;

export const ChangerMotDePasseSchema = z
  .object({
    motDePasseActuel: z.string().min(1, 'Saisissez votre mot de passe actuel.').max(200),
    nouveauMotDePasse: MotDePasseSchema,
  })
  .refine((v) => v.motDePasseActuel !== v.nouveauMotDePasse, {
    message: "Le nouveau mot de passe doit être différent de l'actuel.",
    path: ['nouveauMotDePasse'],
  });
export type ChangerMotDePasse = z.infer<typeof ChangerMotDePasseSchema>;

/** Utilisateur connecté, renvoyé par `/auth/connexion` et `/auth/moi`. */
export const UtilisateurConnecteSchema = z.object({
  id: z.uuid(),
  prenom: z.string(),
  nom: z.string(),
  email: z.string(),
  role: RoleSchema,
  doitChangerMotDePasse: z.boolean(),
});
export type UtilisateurConnecte = z.infer<typeof UtilisateurConnecteSchema>;
