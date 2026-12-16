import { z } from 'zod';
import type { Meteo, StatutProjet } from './enums.js';
import { RoleSchema } from './enums.js';

/** Anomalies relevées à l'import du fichier Excel (docs/04-regles-metier.md §6). */
export const CODES_ANOMALIE_IMPORT = [
  'NOM_NETTOYE',
  'NUMEROS_EN_DOUBLE',
  'RESPONSABLE_A_DESIGNER',
  'CO_RESPONSABLES',
  'RESPONSABLE_INCONNU',
  'AVANCEMENT_A_RENSEIGNER',
  'AVANCEMENT_INVALIDE',
  'TERMINE_FORCE_A_100',
  'TERMINE_OU_MAINTENANCE_A_VERIFIER',
  'STATUT_CONVERTI',
  'STATUT_INCONNU',
  'METEO_A_RENSEIGNER',
  'METEO_INCONNUE',
  'DATES_A_RENSEIGNER',
  'DATE_INVALIDE',
  'DATES_INCOHERENTES',
  'BUDGET_INVALIDE',
  'CLIENT_A_RENSEIGNER',
  'DEJA_PRESENT',
  'ONGLET_NON_IMPORTE',
] as const;
export type CodeAnomalieImport = (typeof CODES_ANOMALIE_IMPORT)[number];

/**
 * - `CORRIGEE` : corrigée automatiquement, pour information
 * - `A_COMPLETER` : la fiche sera créée, mais une information manque ou est à vérifier
 * - `A_DECIDER` : le coordinateur doit choisir avant de confirmer (responsable inconnu)
 * - `IGNOREE` : la ligne ne sera pas importée
 */
export const NIVEAUX_ANOMALIE_IMPORT = ['CORRIGEE', 'A_COMPLETER', 'A_DECIDER', 'IGNOREE'] as const;
export type NiveauAnomalieImport = (typeof NIVEAUX_ANOMALIE_IMPORT)[number];

export interface AnomalieImport {
  code: CodeAnomalieImport;
  niveau: NiveauAnomalieImport;
  message: string;
}

export interface ResponsableImport {
  /** Texte tel qu'il apparaît dans la cellule, nettoyé */
  texte: string;
  /** Clé de rapprochement (cleNomPersonne) */
  cle: string;
  principal: boolean;
  /** Utilisateur reconnu, sinon null (une décision est attendue) */
  utilisateur: { id: string; prenom: string; nom: string } | null;
}

export interface LigneImport {
  /** Numéro de la ligne dans la feuille Excel */
  ligne: number;
  /** Code attribué à la confirmation (dans l'ordre des lignes) */
  codePropose: string | null;
  nomOriginal: string;
  nom: string;
  responsables: ResponsableImport[];
  dateDebut: string | null;
  dateFinPrevue: string | null;
  avancement: number;
  meteo: Meteo | null;
  statut: StatutProjet;
  faitMarquant: string | null;
  budgetPrevu: number | null;
  budgetConsomme: number | null;
  /** Un projet de même nom normalisé existe déjà : ligne ignorée */
  dejaPresent: boolean;
  anomalies: AnomalieImport[];
}

export interface ResponsableInconnu {
  cle: string;
  texte: string;
  /** Proposition de découpage en prénom / nom pour la création du compte */
  prenomPropose: string;
  nomPropose: string;
  lignes: number[];
}

export interface ApercuImport {
  feuille: string;
  ligneEntete: number;
  lignes: LigneImport[];
  responsablesInconnus: ResponsableInconnu[];
  anomaliesGenerales: AnomalieImport[];
  resume: {
    lignesLues: number;
    projetsACreer: number;
    lignesIgnorees: number;
    responsablesReconnus: number;
    responsablesInconnus: number;
    /** Nombre de lignes ayant au moins une anomalie (hors corrections automatiques) */
    fichesACompleter: number;
  };
}

/** Choix du coordinateur pour un responsable inconnu. */
export const DecisionResponsableSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ASSOCIER'), utilisateurId: z.uuid() }),
  z.object({
    type: z.literal('CREER'),
    prenom: z.string().trim().min(1).max(100),
    nom: z.string().trim().min(1).max(100),
    email: z.email('Adresse e-mail invalide.').trim().toLowerCase(),
    role: RoleSchema.default('RESPONSABLE'),
  }),
  z.object({ type: z.literal('IGNORER') }),
]);
export type DecisionResponsable = z.infer<typeof DecisionResponsableSchema>;

export const DecisionsImportSchema = z.object({
  /** Indexé par la clé du responsable inconnu ; sans décision, il est ignoré */
  responsables: z.record(z.string(), DecisionResponsableSchema).default({}),
});
export type DecisionsImport = z.infer<typeof DecisionsImportSchema>;

export interface ResultatImport {
  projetsCrees: number;
  premierCode: string | null;
  dernierCode: string | null;
  lignesIgnorees: number;
  /** Comptes créés, avec leur mot de passe temporaire à transmettre (affiché une seule fois) */
  utilisateursCrees: { email: string; prenom: string; nom: string; motDePasseTemporaire: string }[];
  fichesACompleter: number;
}

/** Les décisions envoyées en texte JSON dans un formulaire multipart (avec le fichier). */
export const DecisionsImportFormulaireSchema = z
  .string()
  .default('{}')
  .transform((texte, ctx): unknown => {
    try {
      return JSON.parse(texte);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Décisions illisibles (JSON attendu).' });
      return z.NEVER;
    }
  })
  .pipe(DecisionsImportSchema);
