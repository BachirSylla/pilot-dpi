import type {
  CategorieBlocage,
  Meteo,
  NiveauRisque,
  Presence,
  Priorite,
  Role,
  StatutAction,
  StatutBlocage,
  StatutJalon,
  StatutProjet,
  StatutReunion,
  StatutRisque,
} from './enums.js';

/** Libellés d'interface : les mêmes à l'écran, dans le PDF et dans les e-mails. */

export const LIBELLES_ROLE: Record<Role, string> = {
  COORDINATEUR: 'Coordinateur',
  RESPONSABLE: 'Responsable',
  MEMBRE: 'Membre',
};

export const LIBELLES_STATUT_PROJET: Record<StatutProjet, string> = {
  NON_DEMARRE: 'Non démarré',
  EN_COURS: 'En cours',
  EN_MAINTENANCE: 'En maintenance',
  SUSPENDU: 'Suspendu',
  TERMINE: 'Terminé',
};

export const LIBELLES_METEO: Record<Meteo, string> = {
  VERT: 'Vert',
  ORANGE: 'Orange',
  ROUGE: 'Rouge',
};

export const LIBELLES_PRIORITE: Record<Priorite, string> = {
  HAUTE: 'Haute',
  MOYENNE: 'Moyenne',
  BASSE: 'Basse',
};

export const LIBELLES_STATUT_JALON: Record<StatutJalon, string> = {
  A_VENIR: 'À venir',
  EN_COURS: 'En cours',
  ATTEINT: 'Atteint',
  ANNULE: 'Annulé',
};

export const LIBELLES_NIVEAU_RISQUE: Record<NiveauRisque, string> = {
  FAIBLE: 'Faible',
  MOYEN: 'Moyen',
  ELEVE: 'Élevé',
};

export const LIBELLES_STATUT_RISQUE: Record<StatutRisque, string> = {
  OUVERT: 'Ouvert',
  CLOS: 'Clos',
};

export const LIBELLES_CATEGORIE_BLOCAGE: Record<CategorieBlocage, string> = {
  INFRASTRUCTURE: 'Infrastructure',
  CLIENT: 'Client',
  RESSOURCE: 'Ressource',
  TECHNIQUE: 'Technique',
  FOURNISSEUR: 'Fournisseur',
  AUTRE: 'Autre',
};

export const LIBELLES_STATUT_BLOCAGE: Record<StatutBlocage, string> = {
  OUVERT: 'Ouvert',
  RESOLU: 'Résolu',
};

export const LIBELLES_STATUT_ACTION: Record<StatutAction, string> = {
  A_FAIRE: 'À faire',
  EN_COURS: 'En cours',
  FAITE: 'Faite',
  ANNULEE: 'Annulée',
};

export const LIBELLES_STATUT_REUNION: Record<StatutReunion, string> = {
  PLANIFIEE: 'Planifiée',
  EN_COURS: 'En cours',
  CLOTUREE: 'Clôturée',
  ANNULEE: 'Annulée',
};

export const LIBELLES_PRESENCE: Record<Presence, string> = {
  PRESENT: 'Présent',
  ABSENT: 'Absent',
  EXCUSE: 'Excusé',
};
