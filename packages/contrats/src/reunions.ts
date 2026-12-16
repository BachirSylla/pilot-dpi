import { z } from 'zod';
import type { ActionDetail } from './actions.js';
import {
  PRESENCES,
  type Meteo,
  type Presence,
  type StatutProjet,
  type StatutReunion,
} from './enums.js';

/**
 * Réunions (module reunions) : planification, séance, clôture (F3, RG-20 à RG-27).
 * Les réunions sont désignées par leur numéro dans les URL (`/reunions/24`).
 */

const DateIso = z.iso.date('Date invalide (format attendu : AAAA-MM-JJ).');
const texteOptionnel = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();
const CodeProjet = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^P\d{3,}$/, 'Code projet invalide.');

// -----------------------------------------------------------------------------
// Planification
// -----------------------------------------------------------------------------

export const PlanifierReunionSchema = z.object({
  titre: z
    .string()
    .trim()
    .min(1, 'Donnez un titre.')
    .max(200)
    .default('Réunion de coordination DPI'),
  /** Date et heure de début (ISO 8601) */
  date: z.iso.datetime({ offset: true, message: 'Date et heure invalides.' }),
  lieu: texteOptionnel(200),
  ordreDuJour: texteOptionnel(4000),
  secretaireId: z.uuid().nullable().optional(),
  /** Vide : tous les utilisateurs actifs sont invités */
  participants: z.array(z.uuid()).max(500).default([]),
});
export type PlanifierReunion = z.infer<typeof PlanifierReunionSchema>;

/** Modification d'une réunion planifiée ; `ANNULEE` l'annule. */
export const ModifierReunionSchema = z.object({
  titre: z.string().trim().min(1, 'Donnez un titre.').max(200).optional(),
  date: PlanifierReunionSchema.shape.date.optional(),
  lieu: texteOptionnel(200),
  ordreDuJour: texteOptionnel(4000),
  secretaireId: z.uuid().nullable().optional(),
  annulee: z.literal(true).optional(),
});
export type ModifierReunion = z.infer<typeof ModifierReunionSchema>;

export const PresenceSchema = z.object({ presence: z.enum(PRESENCES) });
export type ChangerPresence = z.infer<typeof PresenceSchema>;

export const AjouterParticipantSchema = z.object({ utilisateurId: z.uuid() });
export type AjouterParticipant = z.infer<typeof AjouterParticipantSchema>;

// -----------------------------------------------------------------------------
// Séance
// -----------------------------------------------------------------------------

/** RG-22 : ordre de passage, réordonnable. Tous les projets de la réunion, une fois chacun. */
export const OrdrePassageSchema = z.object({
  codes: z.array(CodeProjet).min(1).max(1000),
});
export type OrdrePassage = z.infer<typeof OrdrePassageSchema>;

/** Notes d'un projet en séance (enregistrement automatique, champ par champ). */
export const NotesProjetSchema = z
  .object({
    pointsAbordes: texteOptionnel(10_000),
    blocagesEvoques: texteOptionnel(10_000),
    traite: z.boolean().optional(),
  })
  .refine((n) => Object.values(n).some((v) => v !== undefined), 'Rien à enregistrer.');
export type NotesProjet = z.infer<typeof NotesProjetSchema>;

export const CreerDecisionSchema = z.object({
  libelle: z.string().trim().min(1, 'Décrivez la décision.').max(500),
  description: texteOptionnel(4000),
  /** Projet concerné ; absent pour une décision générale */
  projet: CodeProjet.nullable().optional(),
});
export type CreerDecision = z.infer<typeof CreerDecisionSchema>;

export const ModifierDecisionSchema = z.object({
  libelle: CreerDecisionSchema.shape.libelle.optional(),
  description: texteOptionnel(4000),
});
export type ModifierDecision = z.infer<typeof ModifierDecisionSchema>;

/** Action créée en séance (« + Action ») : libellé, responsable, échéance. */
export const CreerActionReunionSchema = z.object({
  libelle: z.string().trim().min(1, 'Décrivez l’action.').max(300),
  responsableId: z.uuid('Choisissez le responsable de l’action.'),
  echeance: DateIso,
  projet: CodeProjet.nullable().optional(),
  decisionId: z.uuid().nullable().optional(),
});
export type CreerActionReunion = z.infer<typeof CreerActionReunionSchema>;

export const CreerPointDiversSchema = z.object({
  sujet: z.string().trim().min(1, 'Donnez un sujet.').max(300),
  contenu: texteOptionnel(10_000),
});
export type CreerPointDivers = z.infer<typeof CreerPointDiversSchema>;

export const ModifierPointDiversSchema = z.object({
  sujet: CreerPointDiversSchema.shape.sujet.optional(),
  contenu: texteOptionnel(10_000),
});
export type ModifierPointDivers = z.infer<typeof ModifierPointDiversSchema>;

// -----------------------------------------------------------------------------
// Lectures
// -----------------------------------------------------------------------------

export interface Personne {
  id: string;
  prenom: string;
  nom: string;
}

export interface ParticipantReunion extends Personne {
  presence: Presence;
}

export interface ReunionResume {
  id: string;
  numero: number;
  titre: string;
  date: string;
  lieu: string | null;
  statut: StatutReunion;
  animateur: Personne;
  ouverteAt: string | null;
  clotureeAt: string | null;
  nbProjets: number;
  nbTraites: number;
  nbDecisions: number;
  nbActions: number;
}

export interface ReunionDetail extends ReunionResume {
  ordreDuJour: string | null;
  secretaire: Personne | null;
  reunionPrecedente: { numero: number; date: string } | null;
  participants: ParticipantReunion[];
}

/** Page « Réunions » : la prochaine (ou celle en cours), puis les passées. */
export interface ListeReunions {
  enCours: ReunionResume | null;
  planifiees: ReunionResume[];
  passees: ReunionResume[];
}

/** Valeurs comparées d'une réunion à l'autre (comme la vue `v_delta_projets`). */
export interface EtatProjet {
  statut: StatutProjet;
  meteo: Meteo | null;
  avancement: number;
  dateFinPrevue: string | null;
}

export interface ProjetEnSeance {
  code: string;
  nom: string;
  client: string | null;
  responsables: (Personne & { principal: boolean })[];
  /** Maintenant (ou à la clôture, pour une réunion clôturée) */
  etat: EtatProjet;
  /** À la réunion précédente ; null pour un projet nouveau ou sans réunion précédente */
  avant: EtatProjet | null;
  nouveau: boolean;
  ecartAvancement: number | null;
  glissementJours: number | null;
  recul: boolean;
  meteoDegradee: boolean;
  faitMarquant: string | null;
  ordre: number;
  pointsAbordes: string | null;
  blocagesEvoques: string | null;
  traite: boolean;
  risquesOuverts: { id: string; libelle: string; niveau: string; nouveau: boolean }[];
  blocagesOuverts: { id: string; libelle: string; transverse: boolean; nbProjets: number }[];
  actionsOuvertes: ActionDetail[];
}

export interface DecisionDetail {
  id: string;
  libelle: string;
  description: string | null;
  projet: { code: string; nom: string } | null;
  createdAt: string;
}

export interface PointDiversDetail {
  id: string;
  ordre: number;
  sujet: string;
  contenu: string | null;
}

export interface BlocageTransverse {
  id: string;
  libelle: string;
  categorie: string;
  dateOuverture: string;
  projets: { code: string; nom: string }[];
}

/** RG-26 : actions des réunions précédentes, en tête de séance. */
export interface ActionsPrecedentes {
  /** Réunion précédente, pour le titre « Actions de la réunion n° 23 » */
  reunion: { numero: number; date: string } | null;
  /** Bilan des actions décidées à la réunion précédente */
  bilan: { faites: number; enCours: number; aFaire: number; enRetard: number; annulees: number };
  /** Toutes les actions non soldées créées avant cette réunion, retards d'abord */
  ouvertes: ActionDetail[];
}

/** Tout l'écran de réunion en une lecture. */
export interface SeanceReunion {
  reunion: ReunionDetail;
  /** Dans l'ordre de passage */
  projets: ProjetEnSeance[];
  actionsPrecedentes: ActionsPrecedentes;
  blocagesTransverses: BlocageTransverse[];
  pointsDivers: PointDiversDetail[];
  decisions: DecisionDetail[];
  /** Actions décidées pendant cette réunion */
  actions: ActionDetail[];
}

/** Bilan rendu par la clôture (RG-23, RG-24). */
export interface BilanCloture {
  numero: number;
  projetsPhotographies: number;
  traites: number;
  nonTraites: { code: string; nom: string }[];
  decisions: number;
  actions: number;
}
