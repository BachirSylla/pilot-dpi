import ExcelJS from 'exceljs';
import { normaliserTexte } from '@pilot-dpi/contrats';
import { entreeInvalide } from '../../commun/erreurs/erreurs.js';

/** Valeur d'une cellule, réduite à ce dont l'import a besoin. */
export type ValeurCellule = string | number | Date | null;

export interface CelluleBrute {
  valeur: ValeurCellule;
  /** Format de nombre de la cellule (ex. « 0% ») */
  format: string | null;
}

export type Colonne =
  | 'numero'
  | 'projet'
  | 'responsable'
  | 'debut'
  | 'finPrevue'
  | 'avancement'
  | 'meteo'
  | 'statut'
  | 'commentaire'
  | 'budgetPrevu'
  | 'budgetConsomme';

export interface LigneBrute {
  ligne: number;
  cellules: Partial<Record<Colonne, CelluleBrute>>;
}

export interface OngletSecondaire {
  nom: string;
  /** Lignes de données autres que l'exemple du modèle */
  lignes: number;
}

export interface FichierBrut {
  feuille: string;
  ligneEntete: number;
  lignes: LigneBrute[];
  ongletsSecondaires: OngletSecondaire[];
}

const NOM_FEUILLE = 'recapitulatif';
const ONGLETS_SECONDAIRES = ['projets en alerte', 'echeances'];
const LIGNES_RECHERCHE_ENTETE = 30;

/** Intitulé normalisé → colonne. Les colonnes sont reconnues par leur intitulé, pas leur lettre. */
function colonnePourIntitule(intitule: string): Colonne | null {
  const t = normaliserTexte(intitule);
  if (t === 'n°' || t === 'no' || t === 'n' || t === 'numero') return 'numero';
  if (t === 'projet') return 'projet';
  if (t.startsWith('responsable')) return 'responsable';
  if (t === 'debut' || t.startsWith('date de debut')) return 'debut';
  if (t.startsWith('fin prevue')) return 'finPrevue';
  if (t.startsWith('avancement')) return 'avancement';
  if (t === 'meteo') return 'meteo';
  if (t === 'statut') return 'statut';
  if (t.startsWith('commentaire') || t.startsWith('fait marquant')) return 'commentaire';
  if (t.startsWith('budget prevu')) return 'budgetPrevu';
  if (t.startsWith('consomme') || t.startsWith('budget consomme')) return 'budgetConsomme';
  return null;
}

/** Ramène les différentes formes de valeur d'exceljs (formule, texte riche, lien…) à une valeur simple. */
export function valeurSimple(valeur: ExcelJS.CellValue): ValeurCellule {
  if (valeur === null || valeur === undefined) return null;
  if (typeof valeur === 'string' || typeof valeur === 'number') return valeur;
  if (typeof valeur === 'boolean') return String(valeur);
  if (valeur instanceof Date) return valeur;
  if (typeof valeur === 'object') {
    if ('result' in valeur) return valeurSimple(valeur.result as ExcelJS.CellValue);
    if ('richText' in valeur) return valeur.richText.map((r) => r.text).join('');
    if ('text' in valeur) return String(valeur.text);
    if ('error' in valeur) return null;
  }
  return null;
}

const texteCellule = (c: ExcelJS.Cell): string => {
  const v = valeurSimple(c.value);
  return v === null ? '' : String(v);
};

function trouverFeuille(classeur: ExcelJS.Workbook, nom: string): ExcelJS.Worksheet | undefined {
  return classeur.worksheets.find((f) => normaliserTexte(f.name) === nom);
}

function trouverEntete(
  feuille: ExcelJS.Worksheet,
  intitulesRequis: string[],
): { numero: number; ligne: ExcelJS.Row } | null {
  for (let n = 1; n <= Math.min(LIGNES_RECHERCHE_ENTETE, feuille.rowCount); n++) {
    const ligne = feuille.getRow(n);
    const textes: string[] = [];
    ligne.eachCell((c) => textes.push(normaliserTexte(texteCellule(c))));
    if (intitulesRequis.every((i) => textes.includes(i))) return { numero: n, ligne };
  }
  return null;
}

/** Compte les lignes de données d'un onglet secondaire, sans l'exemple du modèle. */
function compterLignesSecondaires(feuille: ExcelJS.Worksheet): number {
  const entete = trouverEntete(feuille, ['projet']);
  if (!entete) return 0;
  let total = 0;
  for (let n = entete.numero + 1; n <= feuille.rowCount; n++) {
    const textes: string[] = [];
    feuille.getRow(n).eachCell((c) => {
      const t = texteCellule(c).trim();
      if (t) textes.push(t);
    });
    if (textes.length === 0) continue;
    if (textes.some((t) => normaliserTexte(t).startsWith('exemple'))) continue;
    total++;
  }
  return total;
}

/** Lit le fichier « Récapitulatif des projets » (docs/04-regles-metier.md §6). */
export async function lireFichierProjets(contenu: Buffer): Promise<FichierBrut> {
  const classeur = new ExcelJS.Workbook();
  try {
    await classeur.xlsx.load(contenu as unknown as ArrayBuffer);
  } catch {
    throw entreeInvalide("Le fichier n'est pas un classeur Excel (.xlsx) lisible.");
  }

  const feuille = trouverFeuille(classeur, NOM_FEUILLE);
  if (!feuille) {
    throw entreeInvalide('Feuille « Récapitulatif » introuvable dans le fichier.');
  }
  const entete = trouverEntete(feuille, ['projet', 'responsable']);
  if (!entete) {
    throw entreeInvalide(
      `Ligne d'en-tête introuvable : aucune des ${LIGNES_RECHERCHE_ENTETE} premières lignes ne contient « Projet » et « Responsable ».`,
    );
  }

  const colonnes = new Map<number, Colonne>();
  entete.ligne.eachCell((c, col) => {
    const colonne = colonnePourIntitule(texteCellule(c));
    if (colonne && ![...colonnes.values()].includes(colonne)) colonnes.set(col, colonne);
  });

  const colonneProjet = [...colonnes.entries()].find(([, c]) => c === 'projet')?.[0];
  const lignes: LigneBrute[] = [];
  for (let n = entete.numero + 1; n <= feuille.rowCount; n++) {
    const ligne = feuille.getRow(n);
    const projet = colonneProjet ? texteCellule(ligne.getCell(colonneProjet)).trim() : '';
    // Arrêt à la première ligne sans projet, ou à la ligne « TOTAL / MOYENNE »
    if (!projet || normaliserTexte(projet).startsWith('total')) break;
    const cellules: LigneBrute['cellules'] = {};
    for (const [col, colonne] of colonnes) {
      const cellule = ligne.getCell(col);
      cellules[colonne] = { valeur: valeurSimple(cellule.value), format: cellule.numFmt ?? null };
    }
    lignes.push({ ligne: n, cellules });
  }

  const ongletsSecondaires = ONGLETS_SECONDAIRES.flatMap((nom) => {
    const f = trouverFeuille(classeur, nom);
    return f ? [{ nom: f.name, lignes: compterLignesSecondaires(f) }] : [];
  });

  return { feuille: feuille.name, ligneEntete: entete.numero, lignes, ongletsSecondaires };
}
