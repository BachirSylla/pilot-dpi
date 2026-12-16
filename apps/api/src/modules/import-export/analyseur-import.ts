import {
  type AnomalieImport,
  type ApercuImport,
  cleNomPersonne,
  type LigneImport,
  type Meteo,
  nettoyerEspaces,
  normaliserTexte,
  type ResponsableImport,
  type ResponsableInconnu,
  STATUTS_AVEC_METEO,
  type StatutProjet,
} from '@pilot-dpi/contrats';
import type { CelluleBrute, FichierBrut, LigneBrute } from './lecteur-excel.js';

export interface ContexteAnalyse {
  utilisateurs: { id: string; prenom: string; nom: string }[];
  /** Noms normalisés des projets déjà en base */
  nomsExistants: Set<string>;
  /** Premier numéro de code libre (P001 → 1) */
  prochainNumero: number;
}

const STATUTS: Record<string, { statut: StatutProjet; converti?: boolean }> = {
  'non demarre': { statut: 'NON_DEMARRE' },
  'en cours': { statut: 'EN_COURS' },
  'en maintenance': { statut: 'EN_MAINTENANCE' },
  suspendu: { statut: 'SUSPENDU' },
  'en attente': { statut: 'SUSPENDU', converti: true },
  termine: { statut: 'TERMINE' },
};

const METEOS: Record<string, Meteo> = { vert: 'VERT', orange: 'ORANGE', rouge: 'ROUGE' };

const anomalie = (
  code: AnomalieImport['code'],
  niveau: AnomalieImport['niveau'],
  message: string,
): AnomalieImport => ({ code, niveau, message });

export const formaterCode = (numero: number): string => `P${String(numero).padStart(3, '0')}`;

const texte = (c: CelluleBrute | undefined): string =>
  c?.valeur === null || c?.valeur === undefined
    ? ''
    : nettoyerEspaces(c.valeur instanceof Date ? c.valeur.toISOString() : String(c.valeur));

/** Nombre lu dans une cellule : `0,98`, `98%`, `25 000 000`… `undefined` si illisible. */
function nombre(c: CelluleBrute | undefined): number | null | undefined {
  if (!c || c.valeur === null || c.valeur === '') return null;
  if (typeof c.valeur === 'number') return c.valeur;
  if (c.valeur instanceof Date) return undefined;
  const brut = c.valeur
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(',', '.')
    .replace(/%$/, '');
  if (brut === '') return null;
  const n = Number(brut);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Avancement : une valeur ≤ 1 ou une cellule au format pourcentage est multipliée
 * par 100 (`1` donne 100 %) ; `98%` donne 98. Résultat arrondi à l'entier.
 * `null` = vide, `undefined` = illisible.
 */
export function lireAvancement(c: CelluleBrute | undefined): number | null | undefined {
  const n = nombre(c);
  if (n === null || n === undefined) return n;
  const enPourcentage = typeof c?.valeur === 'string' ? c.valeur.trim().endsWith('%') : false;
  const valeur = !enPourcentage && (n <= 1 || (c?.format ?? '').includes('%')) ? n * 100 : n;
  const arrondi = Math.round(valeur);
  return arrondi >= 0 && arrondi <= 100 ? arrondi : undefined;
}

/** Date `AAAA-MM-JJ` : cellule date d'Excel ou texte `JJ/MM/AAAA`. `undefined` si illisible. */
export function lireDate(c: CelluleBrute | undefined): string | null | undefined {
  if (!c || c.valeur === null || c.valeur === '') return null;
  if (c.valeur instanceof Date) {
    return Number.isNaN(c.valeur.getTime()) ? undefined : c.valeur.toISOString().slice(0, 10);
  }
  const t = String(c.valeur).trim();
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const [a, m, j] = fr ? [fr[3], fr[2], fr[1]] : iso ? [iso[1], iso[2], iso[3]] : [];
  if (!a || !m || !j) return undefined;
  const date = new Date(Date.UTC(Number(a), Number(m) - 1, Number(j)));
  if (date.getUTCMonth() !== Number(m) - 1) return undefined;
  return date.toISOString().slice(0, 10);
}

/** « Prénom NOM » → proposition de prénom et de nom (mots en majuscules = nom). */
function decouperNom(texteNom: string): { prenom: string; nom: string } {
  const mots = texteNom.split(' ').filter(Boolean);
  const majuscules = mots.filter((m) => m.length > 1 && m === m.toUpperCase());
  if (majuscules.length > 0 && majuscules.length < mots.length) {
    return {
      prenom: mots.filter((m) => !majuscules.includes(m)).join(' '),
      nom: majuscules.join(' '),
    };
  }
  return { prenom: mots.slice(0, -1).join(' ') || texteNom, nom: mots.at(-1) ?? texteNom };
}

function analyserLigne(
  brute: LigneBrute,
  index: Map<string, ContexteAnalyse['utilisateurs'][number]>,
): Omit<LigneImport, 'codePropose' | 'dejaPresent'> {
  const c = brute.cellules;
  const anomalies: AnomalieImport[] = [];

  // Nom
  const nomOriginal = c.projet?.valeur === null ? '' : String(c.projet?.valeur ?? '');
  const nom = nettoyerEspaces(nomOriginal);
  if (nom !== nomOriginal) {
    anomalies.push(
      anomalie('NOM_NETTOYE', 'CORRIGEE', `Espaces superflus retirés du nom (« ${nomOriginal} »).`),
    );
  }

  // Responsables : découpage sur « / », le premier est principal
  const morceaux = texte(c.responsable).split('/').map(nettoyerEspaces).filter(Boolean);
  const responsables: ResponsableImport[] = [];
  for (const morceau of morceaux) {
    const cle = cleNomPersonne(morceau);
    if (responsables.some((r) => r.cle === cle)) continue;
    const u = index.get(cle);
    responsables.push({
      texte: morceau,
      cle,
      principal: responsables.length === 0,
      utilisateur: u ? { id: u.id, prenom: u.prenom, nom: u.nom } : null,
    });
  }
  if (responsables.length === 0) {
    anomalies.push(anomalie('RESPONSABLE_A_DESIGNER', 'A_COMPLETER', 'Responsable à désigner.'));
  } else if (responsables.length > 1) {
    const [principal, ...autres] = responsables;
    anomalies.push(
      anomalie(
        'CO_RESPONSABLES',
        'CORRIGEE',
        `${principal!.texte} sera responsable principal ; co-responsable${autres.length > 1 ? 's' : ''} : ${autres.map((r) => r.texte).join(', ')}.`,
      ),
    );
  }
  for (const r of responsables.filter((x) => !x.utilisateur)) {
    anomalies.push(
      anomalie(
        'RESPONSABLE_INCONNU',
        'A_DECIDER',
        `« ${r.texte} » ne correspond à aucun utilisateur : associez-le à un compte existant ou créez son compte.`,
      ),
    );
  }

  // Statut
  const texteStatut = normaliserTexte(texte(c.statut));
  const correspondance = STATUTS[texteStatut];
  const statut: StatutProjet = correspondance?.statut ?? 'EN_COURS';
  if (!correspondance) {
    anomalies.push(
      anomalie(
        'STATUT_INCONNU',
        'A_COMPLETER',
        texteStatut
          ? `Statut « ${texte(c.statut)} » inconnu : le projet est mis « En cours », à vérifier.`
          : 'Statut vide : le projet est mis « En cours », à vérifier.',
      ),
    );
  } else if (correspondance.converti) {
    anomalies.push(
      anomalie(
        'STATUT_CONVERTI',
        'CORRIGEE',
        `Statut « ${texte(c.statut)} » converti en « Suspendu ».`,
      ),
    );
  }

  // Avancement
  let avancement = lireAvancement(c.avancement);
  if (statut === 'TERMINE' && avancement !== 100) {
    anomalies.push(
      anomalie(
        'TERMINE_FORCE_A_100',
        'CORRIGEE',
        `Projet « Terminé » ${avancement === null || avancement === undefined ? 'sans avancement' : `à ${avancement} %`} : avancement mis à 100 % (RG-01).`,
      ),
    );
    avancement = 100;
  } else if (avancement === null) {
    anomalies.push(
      anomalie(
        'AVANCEMENT_A_RENSEIGNER',
        'A_COMPLETER',
        'Avancement vide : mis à 0 %, à renseigner.',
      ),
    );
  } else if (avancement === undefined) {
    anomalies.push(
      anomalie(
        'AVANCEMENT_INVALIDE',
        'A_COMPLETER',
        `Avancement « ${texte(c.avancement)} » illisible : mis à 0 %, à renseigner.`,
      ),
    );
  }
  const avancementFinal = avancement ?? 0;
  if (avancementFinal === 100 && statut === 'EN_COURS') {
    anomalies.push(
      anomalie(
        'TERMINE_OU_MAINTENANCE_A_VERIFIER',
        'A_COMPLETER',
        'À 100 % mais « En cours » : terminé ou en maintenance ?',
      ),
    );
  }

  // Météo
  const texteMeteo = normaliserTexte(texte(c.meteo));
  const meteo: Meteo | null = METEOS[texteMeteo] ?? null;
  if (texteMeteo && !meteo) {
    anomalies.push(
      anomalie(
        'METEO_INCONNUE',
        'A_COMPLETER',
        `Météo « ${texte(c.meteo)} » inconnue : laissée vide.`,
      ),
    );
  }
  if (!meteo && STATUTS_AVEC_METEO.includes(statut)) {
    anomalies.push(
      anomalie(
        'METEO_A_RENSEIGNER',
        'A_COMPLETER',
        'Météo à renseigner (obligatoire pour un projet actif, RG-06).',
      ),
    );
  }

  // Dates
  const debut = lireDate(c.debut);
  let finPrevue = lireDate(c.finPrevue);
  for (const [valeur, libelle, cellule] of [
    [debut, 'début', c.debut],
    [finPrevue, 'fin prévue', c.finPrevue],
  ] as const) {
    if (valeur === undefined) {
      anomalies.push(
        anomalie(
          'DATE_INVALIDE',
          'A_COMPLETER',
          `Date de ${libelle} « ${texte(cellule)} » illisible : laissée vide.`,
        ),
      );
    }
  }
  if (debut && finPrevue && finPrevue < debut) {
    anomalies.push(
      anomalie(
        'DATES_INCOHERENTES',
        'A_COMPLETER',
        'Fin prévue antérieure au début (RG-03) : fin prévue laissée vide.',
      ),
    );
    finPrevue = null;
  }
  if (!debut || !finPrevue) {
    anomalies.push(anomalie('DATES_A_RENSEIGNER', 'A_COMPLETER', 'Dates à renseigner.'));
  }

  // Budgets
  const budget = (cellule: CelluleBrute | undefined, libelle: string): number | null => {
    const n = nombre(cellule);
    if (n === null) return null;
    if (n === undefined || n < 0) {
      anomalies.push(
        anomalie(
          'BUDGET_INVALIDE',
          'A_COMPLETER',
          `${libelle} « ${texte(cellule)} » illisible : laissé vide.`,
        ),
      );
      return null;
    }
    return Math.round(n);
  };
  const budgetPrevu = budget(c.budgetPrevu, 'Budget prévu');
  const budgetConsomme = budget(c.budgetConsomme, 'Budget consommé');

  // Le fichier n'a pas de colonne client
  anomalies.push(anomalie('CLIENT_A_RENSEIGNER', 'A_COMPLETER', 'Client à renseigner.'));

  return {
    ligne: brute.ligne,
    nomOriginal,
    nom,
    responsables,
    dateDebut: debut ?? null,
    dateFinPrevue: finPrevue ?? null,
    avancement: avancementFinal,
    meteo,
    statut,
    faitMarquant: texte(c.commentaire) || null,
    budgetPrevu,
    budgetConsomme,
    anomalies,
  };
}

/** Construit l'aperçu de l'import : rien n'est écrit en base. */
export function analyserImport(fichier: FichierBrut, contexte: ContexteAnalyse): ApercuImport {
  const index = new Map(
    contexte.utilisateurs.map((u) => [cleNomPersonne(`${u.prenom} ${u.nom}`), u]),
  );
  const anomaliesGenerales: AnomalieImport[] = [];

  // Numéros en double : la colonne N° est ignorée
  const numeros = fichier.lignes.map((l) => texte(l.cellules.numero)).filter(Boolean);
  const doublons = [...new Set(numeros.filter((n, i) => numeros.indexOf(n) !== i))];
  if (doublons.length > 0) {
    anomaliesGenerales.push(
      anomalie(
        'NUMEROS_EN_DOUBLE',
        'CORRIGEE',
        `Numéros en double dans la colonne N° (${doublons.join(', ')}) : la colonne est ignorée, les codes P001… sont attribués dans l'ordre des lignes.`,
      ),
    );
  }

  for (const onglet of fichier.ongletsSecondaires.filter((o) => o.lignes > 0)) {
    anomaliesGenerales.push(
      anomalie(
        'ONGLET_NON_IMPORTE',
        'A_COMPLETER',
        // D61 : ces onglets ne sont pas importés ; le coordinateur les saisit à la main
        `L'onglet « ${onglet.nom} » contient ${onglet.lignes} ligne${onglet.lignes > 1 ? 's' : ''}, qui ne ${onglet.lignes > 1 ? 'sont' : 'est'} pas importée${onglet.lignes > 1 ? 's' : ''} : saisissez ${onglet.lignes > 1 ? 'ces blocages ou actions' : 'ce blocage ou cette action'} à la main après l'import.`,
      ),
    );
  }

  const vus = new Set<string>();
  let numero = contexte.prochainNumero;
  const lignes: LigneImport[] = fichier.lignes.map((brute) => {
    const analyse = analyserLigne(brute, index);
    const cle = normaliserTexte(analyse.nom);
    const dejaPresent = contexte.nomsExistants.has(cle) || vus.has(cle);
    vus.add(cle);
    if (dejaPresent) {
      analyse.anomalies.unshift(
        anomalie(
          'DEJA_PRESENT',
          'IGNOREE',
          contexte.nomsExistants.has(cle)
            ? 'Un projet de même nom existe déjà : ligne ignorée.'
            : 'Projet en double dans le fichier : ligne ignorée.',
        ),
      );
    }
    return { ...analyse, dejaPresent, codePropose: dejaPresent ? null : formaterCode(numero++) };
  });

  const inconnus = new Map<string, ResponsableInconnu>();
  for (const l of lignes.filter((x) => !x.dejaPresent)) {
    for (const r of l.responsables.filter((x) => !x.utilisateur)) {
      const existant = inconnus.get(r.cle);
      if (existant) existant.lignes.push(l.ligne);
      else {
        const { prenom, nom } = decouperNom(r.texte);
        inconnus.set(r.cle, {
          cle: r.cle,
          texte: r.texte,
          prenomPropose: prenom,
          nomPropose: nom,
          lignes: [l.ligne],
        });
      }
    }
  }

  const retenues = lignes.filter((l) => !l.dejaPresent);
  const reconnus = new Set(
    retenues.flatMap((l) =>
      l.responsables.filter((r) => r.utilisateur).map((r) => r.utilisateur!.id),
    ),
  );
  return {
    feuille: fichier.feuille,
    ligneEntete: fichier.ligneEntete,
    lignes,
    responsablesInconnus: [...inconnus.values()],
    anomaliesGenerales,
    resume: {
      lignesLues: lignes.length,
      projetsACreer: retenues.length,
      lignesIgnorees: lignes.length - retenues.length,
      responsablesReconnus: reconnus.size,
      responsablesInconnus: inconnus.size,
      fichesACompleter: retenues.filter((l) =>
        l.anomalies.some((a) => a.niveau === 'A_COMPLETER' || a.niveau === 'A_DECIDER'),
      ).length,
    },
  };
}
