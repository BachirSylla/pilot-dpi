import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

/**
 * Couleurs des documents produits par l'API (compte rendu HTML et PDF, e-mails). Les
 * clients de messagerie ignorent les variables CSS : les valeurs sont donc écrites ici,
 * reprises du thème clair de `docs/design/tokens.css`. Un test vérifie qu'elles restent
 * identiques au fichier de référence (une seule source de vérité).
 */
export const JETONS = {
  '--couleur-fond': '#f2f4f7',
  '--couleur-surface': '#ffffff',
  '--couleur-surface-2': '#eef0f4',
  '--couleur-bordure': '#dfe3ea',
  '--couleur-texte': '#212857',
  '--couleur-texte-doux': '#5a6472',
  '--couleur-texte-faible': '#646d7b',
  '--couleur-texte-inverse': '#ffffff',
  '--couleur-accent': '#3647ba',
  '--couleur-accent-doux': '#e8eaf7',
  '--couleur-navigation': '#212857',
  '--couleur-marque-logo': '#f39221',
  '--meteo-vert': '#1e8e5a',
  '--meteo-vert-fond': '#e3f4eb',
  '--meteo-vert-texte': '#136b43',
  '--meteo-orange': '#cc6a12',
  '--meteo-orange-fond': '#fbeedd',
  '--meteo-orange-texte': '#95520f',
  '--meteo-rouge': '#d2373c',
  '--meteo-rouge-fond': '#fbe3e3',
  '--meteo-rouge-texte': '#a8242a',
  '--couleur-nouveau': '#0a6575',
  '--couleur-nouveau-fond': '#ddf4f7',
  '--delta-hausse': '#3647ba',
  '--delta-baisse': '#c42f35',
} as const;

export type Jeton = keyof typeof JETONS;
export const c = (jeton: Jeton): string => JETONS[jeton];

/**
 * Graisses fixes (400, 500, 600) plutôt que les polices variables : Chrome les intègre au
 * PDF comme de vraies polices, qui s'impriment nettement (les variables sortent en Type 3).
 */
export const POLICE_TEXTE = "'PILOT Texte', 'Segoe UI', Arial, sans-serif";
export const POLICE_TITRE = "'PILOT Titre', 'Segoe UI', Arial, sans-serif";

const exiger = createRequire(import.meta.url);
let policesEnLigne: string | undefined;

/**
 * Polices du design, Geist et Familjen Grotesk (licence OFL) intégrées en `data:` au compte rendu (aperçu et PDF) :
 * aucun appel réseau, rendu identique partout. Inutile pour les e-mails.
 */
export function policesIntegrees(): string {
  policesEnLigne ??= (
    [
      ['PILOT Texte', 'geist', 400],
      ['PILOT Texte', 'geist', 500],
      ['PILOT Texte', 'geist', 600],
      ['PILOT Titre', 'familjen-grotesk', 500],
      ['PILOT Titre', 'familjen-grotesk', 600],
    ] as const
  )
    .map(([famille, paquet, graisse]) => {
      const fichier = `@fontsource/${paquet}/files/${paquet}-latin-${graisse}-normal.woff2`;
      const donnees = readFileSync(exiger.resolve(fichier)).toString('base64');
      return `@font-face{font-family:'${famille}';font-weight:${graisse};font-display:block;src:url(data:font/woff2;base64,${donnees}) format('woff2')}`;
    })
    .join('\n');
  return policesEnLigne;
}

/** Échappe un texte pour l'insérer dans du HTML. */
export function echapper(texte: string | number | null | undefined): string {
  return String(texte ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Texte libre saisi en séance : échappé, retours à la ligne conservés. */
export function paragraphes(texte: string | null | undefined): string {
  return echapper(texte).replace(/\r?\n/g, '<br>');
}
