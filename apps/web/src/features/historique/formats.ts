import {
  type ChangementHistorique,
  type EvenementHistorique,
  LIBELLES_CATEGORIE_BLOCAGE,
  LIBELLES_ENTITE_HISTORIQUE,
  LIBELLES_METEO,
  LIBELLES_NIVEAU_RISQUE,
  LIBELLES_PRIORITE,
  LIBELLES_STATUT_ACTION,
  LIBELLES_STATUT_BLOCAGE,
  LIBELLES_STATUT_JALON,
  LIBELLES_STATUT_PROJET,
  LIBELLES_STATUT_RISQUE,
  type TypeValeurHistorique,
} from '@pilot-dpi/contrats';
import { formaterDate, formaterMontant, formaterPourcent } from '../../lib/formats.ts';

const ENUMERATIONS: Partial<Record<TypeValeurHistorique, Record<string, string>>> = {
  statutProjet: LIBELLES_STATUT_PROJET,
  meteo: LIBELLES_METEO,
  priorite: LIBELLES_PRIORITE,
  statutJalon: LIBELLES_STATUT_JALON,
  niveauRisque: LIBELLES_NIVEAU_RISQUE,
  statutRisque: LIBELLES_STATUT_RISQUE,
  categorieBlocage: LIBELLES_CATEGORIE_BLOCAGE,
  statutBlocage: LIBELLES_STATUT_BLOCAGE,
  statutAction: LIBELLES_STATUT_ACTION,
};

/** Valeur brute de l'historique → texte lisible (« 98 % », « 15 déc. 2026 », « Rouge »). */
export function formaterValeur(type: TypeValeurHistorique, valeur: string | null): string {
  if (valeur === null || valeur === '') return 'vide';
  switch (type) {
    case 'pourcentage':
      return formaterPourcent(Number(valeur));
    case 'date':
    case 'horodatage':
      return formaterDate(valeur);
    case 'montant':
      return formaterMontant(Number(valeur));
    case 'nombre':
      return new Intl.NumberFormat('fr-FR').format(Number(valeur));
    case 'booleen':
      return valeur === 'true' ? 'oui' : 'non';
    case 'texte':
      return valeur;
    default:
      return ENUMERATIONS[type]?.[valeur] ?? valeur;
  }
}

/** « Avancement : 80 % → 98 % » */
export function decrireChangement(c: ChangementHistorique, creation = false): string {
  const apres = formaterValeur(c.type, c.apres);
  if (creation) return `${c.libelle} : ${apres}`;
  return `${c.libelle} : ${formaterValeur(c.type, c.avant)} → ${apres}`;
}

/** Titre d'un événement : « Jalon ajouté : Recette », « Fiche validée : rien de nouveau »… */
export function titreEvenement(e: EvenementHistorique): string {
  const entite = LIBELLES_ENTITE_HISTORIQUE[e.entite];
  const feminin = e.entite === 'actions';
  if (e.entite === 'projets') {
    if (e.operation === 'CREATION') return 'Projet créé';
    if (e.operation === 'SUPPRESSION') return 'Projet supprimé';
    if (e.validation && !e.changements.length) return 'Fiche validée : rien de nouveau';
    return e.validation ? 'Fiche mise à jour et validée' : 'Projet modifié';
  }
  const objet = e.objet ? ` : ${e.objet}` : '';
  if (e.operation === 'CREATION') return `${entite} ${feminin ? 'ajoutée' : 'ajouté'}${objet}`;
  if (e.operation === 'SUPPRESSION') {
    if (e.entite === 'projet_responsables') return `Responsable retiré${objet}`;
    return `${entite} ${feminin ? 'supprimée' : 'supprimé'}${objet}`;
  }
  return `${entite} ${feminin ? 'modifiée' : 'modifié'}${objet}`;
}
