import type { EtatProjet, Meteo, StatutProjet } from '@pilot-dpi/contrats';

/**
 * Règles pures des réunions (docs/04-regles-metier.md §1 et §3), testées sans base.
 */

const STATUTS_TOUJOURS_CONCERNES: readonly StatutProjet[] = [
  'NON_DEMARRE',
  'EN_COURS',
  'EN_MAINTENANCE',
  'SUSPENDU',
];

/**
 * Projets concernés par une réunion : non terminés, plus ceux passés `TERMINE` depuis la
 * réunion précédente, pour annoncer leur fin. Sans réunion précédente, rien à annoncer.
 */
export function estConcerne(
  statut: StatutProjet,
  avant: { statut: StatutProjet } | null,
  aUneReunionPrecedente: boolean,
): boolean {
  if (STATUTS_TOUJOURS_CONCERNES.includes(statut)) return true;
  return aUneReunionPrecedente && avant?.statut !== 'TERMINE';
}

const RANG_METEO: Record<Meteo, number> = { VERT: 0, ORANGE: 1, ROUGE: 2 };
const rang = (m: Meteo | null) => (m ? RANG_METEO[m] : 0);

/**
 * RG-22 : nouveaux projets, puis `ROUGE`, puis `ORANGE`, puis les autres, par code
 * dans chaque groupe.
 */
export function ordreDePassage<T extends { code: string; meteo: Meteo | null; nouveau: boolean }>(
  projets: readonly T[],
): T[] {
  const groupe = (p: T) => (p.nouveau ? 0 : p.meteo === 'ROUGE' ? 1 : p.meteo === 'ORANGE' ? 2 : 3);
  return [...projets].sort((a, b) => groupe(a) - groupe(b) || a.code.localeCompare(b.code));
}

const JOUR_MS = 86_400_000;

/** Comparaison d'un projet à la réunion précédente (même calcul que `v_delta_projets`). */
export function comparer(etat: EtatProjet, avant: EtatProjet | null) {
  const glissementJours =
    avant?.dateFinPrevue && etat.dateFinPrevue
      ? Math.round((Date.parse(etat.dateFinPrevue) - Date.parse(avant.dateFinPrevue)) / JOUR_MS)
      : null;
  return {
    ecartAvancement: avant ? etat.avancement - avant.avancement : null,
    glissementJours,
    recul: !!avant && etat.avancement < avant.avancement,
    meteoDegradee: !!avant && !!etat.meteo && rang(etat.meteo) > rang(avant.meteo),
  };
}
