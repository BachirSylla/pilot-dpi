import { z } from 'zod';
import { type ActionResume, NouvelleActionSchema } from './actions.js';
import type { BlocageDetail } from './blocages.js';
import {
  METEOS,
  PRIORITES,
  STATUTS_PROJET,
  MeteoSchema,
  PrioriteSchema,
  StatutProjetSchema,
  type Meteo,
  type Priorite,
  type StatutProjet,
} from './enums.js';
import type { JalonDetail, RisqueDetail } from './suivi.js';

/** Date sans heure, au format ISO `AAAA-MM-JJ`. */
export const DateIsoSchema = z.iso.date('Date invalide (format attendu : AAAA-MM-JJ).');

/** Montant en FCFA : entier positif. */
export const MontantSchema = z.number().int('Montant en FCFA, sans décimales.').min(0);

// -----------------------------------------------------------------------------
// Anomalies d'une fiche, calculées à partir de son état (« fiches à compléter »)
// -----------------------------------------------------------------------------

export const CODES_ANOMALIE_FICHE = [
  'RESPONSABLE_A_DESIGNER',
  'DATES_A_RENSEIGNER',
  'CLIENT_A_RENSEIGNER',
  'METEO_A_RENSEIGNER',
  'TERMINE_OU_MAINTENANCE_A_VERIFIER',
] as const;
export type CodeAnomalieFiche = (typeof CODES_ANOMALIE_FICHE)[number];

export const LIBELLES_ANOMALIE_FICHE: Record<CodeAnomalieFiche, string> = {
  RESPONSABLE_A_DESIGNER: 'Responsable à désigner',
  DATES_A_RENSEIGNER: 'Dates à renseigner',
  CLIENT_A_RENSEIGNER: 'Client à renseigner',
  METEO_A_RENSEIGNER: 'Météo à renseigner',
  TERMINE_OU_MAINTENANCE_A_VERIFIER: 'À vérifier : terminé ou en maintenance ?',
};

/** Statuts pour lesquels la météo est obligatoire (RG-06). */
export const STATUTS_AVEC_METEO: readonly StatutProjet[] = ['EN_COURS', 'EN_MAINTENANCE'];

export interface EtatFiche {
  statut: StatutProjet;
  meteo: Meteo | null;
  avancement: number;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  clientId: string | null;
  aUnResponsablePrincipal: boolean;
  /** Le responsable principal a un compte actif (faux s'il a été désactivé). */
  principalActif: boolean;
}

/** Ce qu'il reste à compléter sur une fiche (après un import, par exemple). */
export function anomaliesFiche(fiche: EtatFiche): CodeAnomalieFiche[] {
  const anomalies: CodeAnomalieFiche[] = [];
  // RG-15 : un projet en cours de vie dont le principal est désactivé est à réattribuer
  if (!fiche.aUnResponsablePrincipal || (fiche.statut !== 'TERMINE' && !fiche.principalActif)) {
    anomalies.push('RESPONSABLE_A_DESIGNER');
  }
  if (!fiche.dateDebut || !fiche.dateFinPrevue) anomalies.push('DATES_A_RENSEIGNER');
  if (!fiche.clientId) anomalies.push('CLIENT_A_RENSEIGNER');
  if (STATUTS_AVEC_METEO.includes(fiche.statut) && !fiche.meteo) {
    anomalies.push('METEO_A_RENSEIGNER');
  }
  if (fiche.avancement === 100 && fiche.statut === 'EN_COURS') {
    anomalies.push('TERMINE_OU_MAINTENANCE_A_VERIFIER');
  }
  return anomalies;
}

// -----------------------------------------------------------------------------
// Règles de cohérence (RG-01 à RG-07), partagées : l'API les applique,
// le web les affiche à la saisie
// -----------------------------------------------------------------------------

export interface ViolationRegle {
  regle: string;
  champ: string;
  message: string;
}

export interface FichePourRegles {
  statut: StatutProjet;
  meteo: Meteo | null;
  avancement: number;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  faitMarquant: string | null;
  /** Nombre d'actions ouvertes liées au projet (RG-07) */
  nbActionsOuvertes: number;
}

export function verifierReglesProjet(fiche: FichePourRegles): ViolationRegle[] {
  const violations: ViolationRegle[] = [];
  if (!Number.isInteger(fiche.avancement) || fiche.avancement < 0 || fiche.avancement > 100) {
    violations.push({
      regle: 'RG-02',
      champ: 'avancement',
      message: "L'avancement doit être un nombre entier entre 0 et 100.",
    });
  }
  if (fiche.statut === 'TERMINE' && fiche.avancement !== 100) {
    violations.push({
      regle: 'RG-01',
      champ: 'avancement',
      message: 'Un projet terminé doit être à 100 % d’avancement.',
    });
  }
  if (fiche.dateDebut && fiche.dateFinPrevue && fiche.dateFinPrevue < fiche.dateDebut) {
    violations.push({
      regle: 'RG-03',
      champ: 'dateFinPrevue',
      message: 'La date de fin prévue ne peut pas être antérieure à la date de début.',
    });
  }
  if (STATUTS_AVEC_METEO.includes(fiche.statut) && !fiche.meteo) {
    violations.push({
      regle: 'RG-06',
      champ: 'meteo',
      message: 'La météo est obligatoire pour un projet en cours ou en maintenance.',
    });
  }
  if (fiche.meteo === 'ORANGE' || fiche.meteo === 'ROUGE') {
    if (!fiche.faitMarquant?.trim()) {
      violations.push({
        regle: 'RG-07',
        champ: 'faitMarquant',
        message: 'Un projet à l’orange ou au rouge doit avoir un fait marquant.',
      });
    }
    if (fiche.nbActionsOuvertes === 0) {
      violations.push({
        regle: 'RG-07',
        champ: 'meteo',
        message: 'Un projet à l’orange ou au rouge doit avoir au moins une action ouverte.',
      });
    }
  }
  return violations;
}

/**
 * RG-09 : à 100 % avec le statut « En cours », l'interface suggère « Terminé » ou
 * « En maintenance », sans bloquer.
 */
export function suggererFinDeProjet(fiche: { statut: StatutProjet; avancement: number }): boolean {
  return fiche.statut === 'EN_COURS' && fiche.avancement === 100;
}

// -----------------------------------------------------------------------------
// Entrées
// -----------------------------------------------------------------------------

/** Création d'un projet par le coordinateur (RG-05 : champs obligatoires). */
export const CreerProjetSchema = z.object({
  nom: z.string().trim().min(1, 'Le nom est obligatoire.').max(200),
  description: z.string().trim().max(5000).optional(),
  clientId: z.uuid().optional(),
  statut: StatutProjetSchema.default('NON_DEMARRE'),
  meteo: MeteoSchema.optional(),
  priorite: PrioriteSchema.default('MOYENNE'),
  avancement: z.number().int().min(0).max(100).default(0),
  dateDebut: DateIsoSchema,
  dateFinPrevue: DateIsoSchema,
  responsablePrincipalId: z.uuid('Le responsable principal est obligatoire.'),
  coResponsableIds: z.array(z.uuid()).max(10).default([]),
  faitMarquant: z.string().trim().max(1000).optional(),
  chargeEstimeeJH: z.number().min(0).max(100000).optional(),
  budgetPrevu: MontantSchema.optional(),
  budgetConsomme: MontantSchema.optional(),
});
export type CreerProjet = z.infer<typeof CreerProjetSchema>;

/** Texte facultatif : une chaîne vide devient `null` (champ effacé). */
const texteOuNull = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();

/**
 * Mise à jour de la fiche par un responsable (F2) ou le coordinateur. Le formulaire
 * envoie toutes les valeurs (pré-rempli). Valider la fiche met `derniereMiseAJour` à
 * maintenant. `nouvelleAction` crée l'action demandée par RG-07 dans la même transaction.
 */
export const MajFicheSchema = z.object({
  statut: StatutProjetSchema,
  meteo: MeteoSchema.nullable(),
  avancement: z
    .number({ error: 'Saisissez un nombre entre 0 et 100.' })
    .int('L’avancement est un nombre entier.')
    .min(0, 'L’avancement est compris entre 0 et 100.')
    .max(100, 'L’avancement est compris entre 0 et 100.'),
  faitMarquant: texteOuNull(1000),
  dateDebut: DateIsoSchema.nullable(),
  dateFinPrevue: DateIsoSchema.nullable(),
  nouvelleAction: NouvelleActionSchema.optional(),
});
export type MajFiche = z.infer<typeof MajFicheSchema>;

/** Informations que seul le coordinateur modifie (F1), dont le budget (RG-12). */
export const ModifierProjetSchema = z
  .object({
    nom: z.string().trim().min(1, 'Le nom est obligatoire.').max(200),
    description: texteOuNull(5000),
    clientId: z.uuid().nullable(),
    priorite: PrioriteSchema,
    chargeEstimeeJH: z.number().min(0).max(100000).nullable(),
    budgetPrevu: MontantSchema.nullable(),
    budgetConsomme: MontantSchema.nullable(),
  })
  .partial();
export type ModifierProjet = z.infer<typeof ModifierProjetSchema>;

/**
 * Responsables d'un projet, fixés par le coordinateur (RG-04 : un seul principal).
 * Un membre désigné devient responsable (RG-13). `actionsATransferer` : actions ouvertes
 * des personnes retirées, confiées au responsable principal dans la même transaction (RG-14).
 */
export const ResponsablesProjetSchema = z
  .object({
    responsablePrincipalId: z.uuid('Choisissez le responsable principal.'),
    coResponsableIds: z.array(z.uuid()).max(10).default([]),
    actionsATransferer: z.array(z.uuid()).max(200).default([]),
  })
  .refine((r) => !r.coResponsableIds.includes(r.responsablePrincipalId), {
    path: ['coResponsableIds'],
    message: 'Le responsable principal ne peut pas être aussi co-responsable.',
  });
export type ResponsablesProjet = z.infer<typeof ResponsablesProjetSchema>;

/** Colonnes de tri de la liste (F1). */
export const TRIS_PROJETS = [
  'code',
  'nom',
  'avancement',
  'dateFinPrevue',
  'meteo',
  'derniereMiseAJour',
] as const;
export type TriProjets = (typeof TRIS_PROJETS)[number];

/** Une valeur ou plusieurs séparées par des virgules : `?statut=EN_COURS,SUSPENDU`. */
function listeDe<const T extends readonly [string, ...string[]]>(valeurs: T) {
  return z
    .string()
    .transform((v) => v.split(',').filter(Boolean))
    .pipe(z.array(z.enum(valeurs)))
    .optional();
}

export const FiltresProjetsSchema = z.object({
  recherche: z.string().trim().max(100).optional(),
  statut: listeDe(STATUTS_PROJET),
  meteo: listeDe(METEOS),
  priorite: listeDe(PRIORITES),
  clientId: z.uuid().optional(),
  responsableId: z.uuid().optional(),
  /** Seulement les fiches qui ont des anomalies */
  aCompleter: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  tri: z
    .string()
    .regex(/^[a-zA-Z]+:(asc|desc)$/)
    .refine((v) => (TRIS_PROJETS as readonly string[]).includes(v.split(':')[0] ?? ''), {
      message: 'Tri inconnu.',
    })
    .default('code:asc'),
  page: z.coerce.number().int().min(1).default(1),
  taille: z.coerce.number().int().min(1).max(200).default(50),
});
export type FiltresProjets = z.infer<typeof FiltresProjetsSchema>;

// -----------------------------------------------------------------------------
// Sorties
// -----------------------------------------------------------------------------

export interface ResponsableProjet {
  id: string;
  prenom: string;
  nom: string;
  principal: boolean;
  /** Faux si le compte a été désactivé (RG-15) */
  actif: boolean;
}

// -----------------------------------------------------------------------------
// Désactivation d'un utilisateur : ce qu'il porte, et sa réaffectation (RG-15)
// -----------------------------------------------------------------------------

export interface ResponsabilitesUtilisateur {
  projets: { code: string; nom: string; statut: StatutProjet; principal: boolean }[];
  actions: {
    id: string;
    libelle: string;
    echeance: string;
    projet: { code: string; nom: string } | null;
  }[];
}

export const DesactivationSchema = z.object({
  /** Remplaçant sur chaque projet ; un projet absent de la liste reste tel quel. */
  projets: z
    .array(z.object({ code: z.string().min(1), remplacantId: z.uuid() }))
    .max(200)
    .default([]),
  /** Nouveau responsable de chaque action ouverte ; une action absente reste à son nom. */
  actions: z
    .array(z.object({ id: z.uuid(), responsableId: z.uuid() }))
    .max(500)
    .default([]),
});
export type Desactivation = z.infer<typeof DesactivationSchema>;

/** Ce qui est comparé d'une réunion à l'autre (vue v_delta_projets). */
export interface PhotoProjet {
  avancement: number;
  meteo: Meteo | null;
  dateFinPrevue: string | null;
}

export interface ProjetResume {
  id: string;
  code: string;
  nom: string;
  client: { id: string; nom: string; sigle: string | null } | null;
  statut: StatutProjet;
  meteo: Meteo | null;
  priorite: Priorite;
  avancement: number;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  /** « Commentaire / fait marquant » du fichier Excel */
  faitMarquant: string | null;
  derniereMiseAJour: string | null;
  responsables: ResponsableProjet[];
  /** Fiche validée depuis la dernière réunion clôturée */
  ficheAJour: boolean;
  anomalies: CodeAnomalieFiche[];
  /**
   * Valeurs à la dernière réunion clôturée, pour montrer le mouvement (« 80 → 98 % +18 ») ;
   * null s'il n'y a pas encore eu de réunion ou si le projet n'y figurait pas.
   */
  depuisDerniereReunion: PhotoProjet | null;
  /** Projet apparu depuis la dernière réunion clôturée (badge « Nouveau ») */
  nouveau: boolean;
  /** Présents uniquement pour le coordinateur (RG-12) */
  budgetPrevu?: number | null;
  budgetConsomme?: number | null;
}

/** Valeurs du projet à la dernière réunion clôturée, affichées à côté de chaque champ (F2). */
export interface ValeursDerniereReunion {
  reunionNumero: number;
  reunionDate: string;
  statut: StatutProjet;
  meteo: Meteo | null;
  avancement: number;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  faitMarquant: string | null;
}

export interface ProjetDetail extends ProjetResume {
  description: string | null;
  dateFinReelle: string | null;
  chargeEstimeeJH: number | null;
  faitMarquant: string | null;
  createdAt: string;
  updatedAt: string;
  jalons: JalonDetail[];
  /** Ouverts d'abord, puis clos */
  risques: RisqueDetail[];
  blocagesOuverts: BlocageDetail[];
  actionsOuvertes: ActionResume[];
  derniereReunion: ValeursDerniereReunion | null;
  /** Depuis quand la météo a sa valeur actuelle (lu dans l'historique) : « Rouge depuis le … » */
  meteoDepuis: string | null;
  /** Auteur de la dernière validation de la fiche : « Mis à jour il y a … par Prénom NOM » */
  derniereMiseAJourPar: { id: string; prenom: string; nom: string } | null;
}
