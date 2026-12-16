import type { Meteo, OperationHistorique } from './enums.js';

/**
 * Historique lisible d'un projet (F7). La table `historique` est écrite par le trigger
 * `fn_historiser()` avec les noms de colonnes SQL ; ce dictionnaire les traduit en
 * libellés d'interface. Un champ absent du dictionnaire n'est pas affiché.
 */

export const ENTITES_HISTORIQUE = [
  'projets',
  'projet_responsables',
  'jalons',
  'risques',
  'blocages',
  'actions',
] as const;
export type EntiteHistorique = (typeof ENTITES_HISTORIQUE)[number];

export const LIBELLES_ENTITE_HISTORIQUE: Record<EntiteHistorique, string> = {
  projets: 'Projet',
  projet_responsables: 'Responsable',
  jalons: 'Jalon',
  risques: 'Risque',
  blocages: 'Blocage',
  actions: 'Action',
};

export type TypeValeurHistorique =
  | 'texte'
  | 'nombre'
  | 'pourcentage'
  | 'date'
  | 'horodatage'
  | 'montant'
  | 'booleen'
  | 'statutProjet'
  | 'meteo'
  | 'priorite'
  | 'statutJalon'
  | 'niveauRisque'
  | 'statutRisque'
  | 'categorieBlocage'
  | 'statutBlocage'
  | 'statutAction';

export interface ChampHistorique {
  libelle: string;
  type: TypeValeurHistorique;
}

/** Colonnes dont la valeur est un identifiant : l'API la remplace par un nom lisible. */
export const CHAMPS_REFERENCE = {
  client_id: 'client',
  utilisateur_id: 'utilisateur',
  responsable_id: 'utilisateur',
} as const;

/** Champs réservés au coordinateur (RG-12) : retirés de l'historique pour les autres. */
export const CHAMPS_HISTORIQUE_BUDGET = ['budget_prevu', 'budget_consomme'] as const;

/** Colonne de validation de la fiche : affichée comme « Fiche validée ». */
export const CHAMP_VALIDATION_FICHE = 'derniere_mise_a_jour';

export const CHAMPS_HISTORIQUE: Record<EntiteHistorique, Record<string, ChampHistorique>> = {
  projets: {
    nom: { libelle: 'Nom', type: 'texte' },
    description: { libelle: 'Description', type: 'texte' },
    client_id: { libelle: 'Client', type: 'texte' },
    statut: { libelle: 'Statut', type: 'statutProjet' },
    meteo: { libelle: 'Météo', type: 'meteo' },
    priorite: { libelle: 'Priorité', type: 'priorite' },
    avancement: { libelle: 'Avancement', type: 'pourcentage' },
    date_debut: { libelle: 'Début', type: 'date' },
    date_fin_prevue: { libelle: 'Fin prévue', type: 'date' },
    date_fin_reelle: { libelle: 'Fin réelle', type: 'date' },
    charge_estimee_jh: { libelle: 'Charge estimée (j/h)', type: 'nombre' },
    budget_prevu: { libelle: 'Budget prévu', type: 'montant' },
    budget_consomme: { libelle: 'Budget consommé', type: 'montant' },
    fait_marquant: { libelle: 'Fait marquant', type: 'texte' },
  },
  projet_responsables: {
    utilisateur_id: { libelle: 'Responsable', type: 'texte' },
    principal: { libelle: 'Responsable principal', type: 'booleen' },
  },
  jalons: {
    libelle: { libelle: 'Libellé', type: 'texte' },
    statut: { libelle: 'Statut', type: 'statutJalon' },
    date_debut: { libelle: 'Début', type: 'date' },
    date_fin_prevue: { libelle: 'Fin prévue', type: 'date' },
    date_fin_reelle: { libelle: 'Fin réelle', type: 'date' },
  },
  risques: {
    libelle: { libelle: 'Libellé', type: 'texte' },
    description: { libelle: 'Description', type: 'texte' },
    niveau: { libelle: 'Niveau', type: 'niveauRisque' },
    statut: { libelle: 'Statut', type: 'statutRisque' },
    plan_traitement: { libelle: 'Plan de traitement', type: 'texte' },
  },
  blocages: {
    libelle: { libelle: 'Libellé', type: 'texte' },
    description: { libelle: 'Description', type: 'texte' },
    categorie: { libelle: 'Catégorie', type: 'categorieBlocage' },
    statut: { libelle: 'Statut', type: 'statutBlocage' },
    transverse: { libelle: 'Transverse', type: 'booleen' },
  },
  actions: {
    libelle: { libelle: 'Libellé', type: 'texte' },
    responsable_id: { libelle: 'Responsable', type: 'texte' },
    echeance: { libelle: 'Échéance', type: 'date' },
    statut: { libelle: 'Statut', type: 'statutAction' },
    commentaire: { libelle: 'Commentaire', type: 'texte' },
  },
};

export interface ChangementHistorique {
  champ: string;
  libelle: string;
  type: TypeValeurHistorique;
  avant: string | null;
  apres: string | null;
}

/** Une modification : les lignes d'historique d'une même transaction sur un même objet. */
export interface EvenementHistorique {
  id: string;
  date: string;
  auteur: { id: string; prenom: string; nom: string } | null;
  entite: EntiteHistorique;
  operation: OperationHistorique;
  /** Nom de l'objet (jalon, risque, responsable…) ; `null` pour le projet lui-même */
  objet: string | null;
  /** La fiche a été validée (seule, c'est « Rien de nouveau ») */
  validation: boolean;
  changements: ChangementHistorique[];
}

/** Un point du graphique d'avancement : une réunion clôturée, puis aujourd'hui. */
export interface PointAvancement {
  libelle: string;
  date: string;
  avancement: number;
  meteo: Meteo | null;
}

export interface HistoriqueProjet {
  evenements: EvenementHistorique[];
  courbe: PointAvancement[];
}
