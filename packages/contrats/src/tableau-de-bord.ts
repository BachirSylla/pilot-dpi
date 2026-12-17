import type { Meteo, NiveauAlerte, StatutProjet } from './enums.js';

/** « Projets actifs » du tableau de bord : ni suspendus ni terminés. */
export const STATUTS_PROJET_ACTIF = [
  'NON_DEMARRE',
  'EN_COURS',
  'EN_MAINTENANCE',
] as const satisfies readonly StatutProjet[];

export type RepartitionMeteo = Record<Meteo | 'SANS', number>;

/** Une ligne de « À regarder en premier » : un projet (ses raisons) ou une action en retard. */
export interface ElementARegarder {
  genre: 'PROJET' | 'ACTION';
  niveau: NiveauAlerte;
  /** Code du projet concerné (plaque), s'il y en a un */
  code: string | null;
  meteo: Meteo | null;
  titre: string;
  /** Raisons lisibles, de la plus grave à la moins grave */
  raisons: string[];
  /** Route de l'application à ouvrir */
  lien: string;
}

export interface PointTendance {
  /** Numéro de réunion ; null pour « aujourd'hui » */
  numero: number | null;
  date: string;
  avancementMoyen: number;
  meteo: RepartitionMeteo;
}

export interface ChargePersonne {
  id: string;
  prenom: string;
  nom: string;
  /** Projets non terminés portés (principal ou co-responsable) */
  projets: number;
  actionsOuvertes: number;
  actionsEnRetard: number;
}

export interface TableauDeBord {
  projets: {
    total: number;
    actifs: number;
    /** Créés depuis la dernière réunion clôturée */
    nouveaux: number;
    /** Projets actifs */
    meteo: RepartitionMeteo;
    avancementMoyen: number;
  };
  derniereReunion: { numero: number; date: string } | null;
  prochaineReunion: {
    numero: number;
    date: string;
    lieu: string | null;
    /** Fiches à jour sur les fiches attendues (projets non terminés) */
    fichesAJour: number;
    fichesAttendues: number;
    /** Responsables qui ont au moins une fiche pas à jour */
    retardataires: { id: string; prenom: string; nom: string; fiches: number }[];
  } | null;
  alertes: { actives: number; critiques: number };
  actions: { ouvertes: number; enRetard: number };
  aRegarder: ElementARegarder[];
  charge: ChargePersonne[];
  /** Les 6 dernières réunions clôturées, puis aujourd'hui */
  tendance: PointTendance[];
  /** RG-12 : présent seulement pour le coordinateur (projets actifs) */
  budget?: { prevu: number; consomme: number };
  /** Pour l'utilisateur connecté : ses projets et ses actions */
  moi: {
    projets: {
      code: string;
      nom: string;
      meteo: Meteo | null;
      avancement: number;
      ficheAJour: boolean;
    }[];
    actionsOuvertes: number;
    actionsEnRetard: number;
  };
}
