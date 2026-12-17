import { z } from 'zod';

/*
 * Énumérations partagées : mêmes valeurs, dans le même ordre, que
 * apps/api/prisma/schema.prisma. Un test de l'API vérifie l'égalité.
 */

export const ROLES = ['COORDINATEUR', 'RESPONSABLE', 'MEMBRE'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

export const STATUTS_PROJET = [
  'NON_DEMARRE',
  'EN_COURS',
  'EN_MAINTENANCE',
  'SUSPENDU',
  'TERMINE',
] as const;
export const StatutProjetSchema = z.enum(STATUTS_PROJET);
export type StatutProjet = z.infer<typeof StatutProjetSchema>;

export const METEOS = ['VERT', 'ORANGE', 'ROUGE'] as const;
export const MeteoSchema = z.enum(METEOS);
export type Meteo = z.infer<typeof MeteoSchema>;

export const PRIORITES = ['HAUTE', 'MOYENNE', 'BASSE'] as const;
export const PrioriteSchema = z.enum(PRIORITES);
export type Priorite = z.infer<typeof PrioriteSchema>;

export const STATUTS_JALON = ['A_VENIR', 'EN_COURS', 'ATTEINT', 'ANNULE'] as const;
export const NIVEAUX_RISQUE = ['FAIBLE', 'MOYEN', 'ELEVE'] as const;
export const STATUTS_RISQUE = ['OUVERT', 'CLOS'] as const;
export const CATEGORIES_BLOCAGE = [
  'INFRASTRUCTURE',
  'CLIENT',
  'RESSOURCE',
  'TECHNIQUE',
  'FOURNISSEUR',
  'AUTRE',
] as const;
export const STATUTS_BLOCAGE = ['OUVERT', 'RESOLU'] as const;
export const STATUTS_REUNION = ['PLANIFIEE', 'EN_COURS', 'CLOTUREE', 'ANNULEE'] as const;
export const PRESENCES = ['PRESENT', 'ABSENT', 'EXCUSE'] as const;
export const STATUTS_ACTION = ['A_FAIRE', 'EN_COURS', 'FAITE', 'ANNULEE'] as const;
export const STATUTS_COMPTE_RENDU = ['BROUILLON', 'DIFFUSE', 'VALIDE'] as const;
export const TYPES_ALERTE = [
  'FICHE_NON_A_JOUR',
  'PROJET_STAGNANT',
  'BLOQUE_EN_FIN',
  'DATE_DEPASSEE',
  'JALON_EN_RETARD',
  'METEO_SANS_ACTION',
  'ACTION_EN_RETARD',
] as const;
export const NIVEAUX_ALERTE = ['ATTENTION', 'CRITIQUE'] as const;
export const STATUTS_ALERTE = ['ACTIVE', 'RESOLUE', 'IGNOREE'] as const;
export const CANAUX_NOTIFICATION = ['EMAIL', 'WHATSAPP', 'SMS'] as const;
export const TYPES_NOTIFICATION = [
  'INVITATION_REUNION',
  'RAPPEL_MISE_A_JOUR',
  'RELANCE_ACTION',
  'ALERTE',
  'COMPTE_RENDU',
] as const;
export const STATUTS_NOTIFICATION = ['EN_ATTENTE', 'ENVOYEE', 'ECHEC'] as const;
export const OPERATIONS_HISTORIQUE = ['CREATION', 'MODIFICATION', 'SUPPRESSION'] as const;

/** Toutes les énumérations, indexées par leur nom Prisma (sert au test d'égalité). */
export type StatutJalon = (typeof STATUTS_JALON)[number];
export type NiveauRisque = (typeof NIVEAUX_RISQUE)[number];
export type StatutRisque = (typeof STATUTS_RISQUE)[number];
export type CategorieBlocage = (typeof CATEGORIES_BLOCAGE)[number];
export type StatutBlocage = (typeof STATUTS_BLOCAGE)[number];
export type StatutAction = (typeof STATUTS_ACTION)[number];
export type StatutReunion = (typeof STATUTS_REUNION)[number];
export type Presence = (typeof PRESENCES)[number];
export type OperationHistorique = (typeof OPERATIONS_HISTORIQUE)[number];
export type StatutCompteRendu = (typeof STATUTS_COMPTE_RENDU)[number];
export type CanalNotification = (typeof CANAUX_NOTIFICATION)[number];
export type TypeNotification = (typeof TYPES_NOTIFICATION)[number];
export type StatutNotification = (typeof STATUTS_NOTIFICATION)[number];
export type TypeAlerte = (typeof TYPES_ALERTE)[number];
export type NiveauAlerte = (typeof NIVEAUX_ALERTE)[number];
export type StatutAlerte = (typeof STATUTS_ALERTE)[number];

export const ENUMERATIONS = {
  Role: ROLES,
  StatutProjet: STATUTS_PROJET,
  Meteo: METEOS,
  Priorite: PRIORITES,
  StatutJalon: STATUTS_JALON,
  NiveauRisque: NIVEAUX_RISQUE,
  StatutRisque: STATUTS_RISQUE,
  CategorieBlocage: CATEGORIES_BLOCAGE,
  StatutBlocage: STATUTS_BLOCAGE,
  StatutReunion: STATUTS_REUNION,
  Presence: PRESENCES,
  StatutAction: STATUTS_ACTION,
  StatutCompteRendu: STATUTS_COMPTE_RENDU,
  TypeAlerte: TYPES_ALERTE,
  NiveauAlerte: NIVEAUX_ALERTE,
  StatutAlerte: STATUTS_ALERTE,
  CanalNotification: CANAUX_NOTIFICATION,
  TypeNotification: TYPES_NOTIFICATION,
  StatutNotification: STATUTS_NOTIFICATION,
  OperationHistorique: OPERATIONS_HISTORIQUE,
} as const;
