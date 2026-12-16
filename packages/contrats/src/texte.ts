/** Outils de texte communs à l'API et au web. */

/** Remplace les espaces multiples par un seul et retire ceux des extrémités. */
export function nettoyerEspaces(texte: string): string {
  return texte.replace(/\s+/g, ' ').trim();
}

/** Minuscules, sans accents ni espaces superflus : sert aux comparaisons. */
export function normaliserTexte(texte: string): string {
  return nettoyerEspaces(texte.normalize('NFD').replace(/\p{Diacritic}/gu, '')).toLowerCase();
}

/**
 * Clé de rapprochement d'un nom de personne : insensible à la casse, aux accents
 * et à l'ordre prénom / nom (« Awa DIALLO » = « diallo awa »).
 */
export function cleNomPersonne(texte: string): string {
  return normaliserTexte(texte.replace(/[-'’.]/g, ' '))
    .split(' ')
    .filter(Boolean)
    .sort()
    .join(' ');
}

/** « Prénom NOM », format d'affichage des personnes. */
export function nomComplet(personne: { prenom: string; nom: string }): string {
  return `${personne.prenom} ${personne.nom.toUpperCase()}`;
}
