import {
  type ContenuCompteRendu,
  LIBELLES_METEO,
  LIBELLES_STATUT_ACTION,
  LIBELLES_STATUT_PROJET,
  type LigneActionCR,
  type Meteo,
  type ProjetCR,
  STATUTS_PROJET,
  type StatutCompteRendu,
} from '@pilot-dpi/contrats';
import {
  formaterDate,
  formaterDateLongue,
  formaterEcart,
  formaterHeure,
  formaterPourcent,
} from '../../commun/documents/formats.js';
import {
  c,
  echapper as e,
  paragraphes,
  POLICE_TEXTE,
  POLICE_TITRE,
  policesIntegrees,
} from '../../commun/documents/jetons.js';

/**
 * Gabarit unique du compte rendu (D23) : le même HTML sert à l'aperçu dans l'application
 * et au PDF. Document autonome : styles en ligne, aucune ressource externe.
 */
export interface OptionsRendu {
  statut: StatutCompteRendu;
  version: number;
  /** Mise en page pour le PDF (sans marges ni fond) ; sinon, aperçu dans l'application */
  pourPdf: boolean;
  genereLe: string;
}

const FORMES: Record<Meteo, string> = {
  VERT: `<circle cx="7" cy="7" r="6" fill="${c('--meteo-vert')}"/>`,
  ORANGE: `<polygon points="7,1 13.5,12.5 0.5,12.5" fill="${c('--meteo-orange')}"/>`,
  ROUGE: `<polygon points="7,0.5 13.5,7 7,13.5 0.5,7" fill="${c('--meteo-rouge')}"/>`,
};
const TEXTE_METEO: Record<Meteo, string> = {
  VERT: c('--meteo-vert-texte'),
  ORANGE: c('--meteo-orange-texte'),
  ROUGE: c('--meteo-rouge-texte'),
};
const FOND_METEO: Record<Meteo, string> = {
  VERT: c('--meteo-vert-fond'),
  ORANGE: c('--meteo-orange-fond'),
  ROUGE: c('--meteo-rouge-fond'),
};

function picto(meteo: Meteo | null, taille = 12): string {
  const forme = meteo
    ? FORMES[meteo]
    : `<circle cx="7" cy="7" r="5.5" fill="none" stroke="${c('--couleur-texte-faible')}" stroke-width="1.5" stroke-dasharray="2 2"/>`;
  return `<svg class="picto" width="${taille}" height="${taille}" viewBox="0 0 14 14" aria-hidden="true">${forme}</svg>`;
}

function meteoTexte(meteo: Meteo | null): string {
  if (!meteo) return `${picto(null)}<span class="doux">Sans météo</span>`;
  return `${picto(meteo)}<span style="color:${TEXTE_METEO[meteo]};font-weight:600">${LIBELLES_METEO[meteo]}</span>`;
}

const LOGO = `<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="${c('--couleur-navigation')}"/><path d="M5 16.5 L9.5 11.5 L13 14 L19 7.5" fill="none" stroke="${c('--couleur-marque-logo')}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 7.5 H19 V11" fill="none" stroke="${c('--couleur-marque-logo')}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function styles(pourPdf: boolean): string {
  return `
${policesIntegrees()}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:${pourPdf ? c('--couleur-surface') : c('--couleur-fond')};color:${c('--couleur-texte')};font-family:${POLICE_TEXTE};font-size:10.5pt;line-height:1.5}
.page{max-width:820px;margin:0 auto;background:${c('--couleur-surface')};padding:${pourPdf ? '0' : '40px 48px'}}
h1,h2,h3{font-family:${POLICE_TITRE};font-weight:600;letter-spacing:-0.02em;margin:0}
h1{font-size:22pt;line-height:1.15}
h2{font-size:13.5pt;margin:28px 0 10px;padding-bottom:6px;border-bottom:1px solid ${c('--couleur-bordure')};display:flex;gap:10px;align-items:baseline}
h2 .num{font-family:${POLICE_TEXTE};font-size:9pt;font-weight:600;color:${c('--couleur-texte-faible')};letter-spacing:0.1em}
h3{font-size:11.5pt}
p{margin:0 0 6px}
strong,b{font-weight:600}
.legende{font-size:8pt;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${c('--couleur-texte-doux')}}
.doux{color:${c('--couleur-texte-doux')}}
.faible{color:${c('--couleur-texte-faible')}}
.picto{display:inline-block;vertical-align:-1px;margin-right:5px}
.marque{display:flex;align-items:center;gap:10px;margin-bottom:18px}
.marque .nom{font-family:${POLICE_TITRE};font-weight:600;font-size:11pt}
.etat{margin-left:auto;font-size:8.5pt;font-weight:600;padding:3px 10px;border-radius:999px;background:${c('--couleur-surface-2')};color:${c('--couleur-texte-doux')}}
.etat.brouillon{background:${c('--meteo-orange-fond')};color:${c('--meteo-orange-texte')}}
.sous-titre{margin-top:6px;font-size:11pt;color:${c('--couleur-texte-doux')}}
.grille{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 24px;margin-top:14px}
.grille .large{grid-column:1/-1}
ul.noms{margin:2px 0 0;padding:0;list-style:none;columns:3;column-gap:24px}
ul.noms li{break-inside:avoid;padding:1px 0}
.chiffres{display:flex;gap:10px;flex-wrap:wrap}
.chiffre{flex:1 1 0;min-width:96px;border:1px solid ${c('--couleur-bordure')};border-radius:10px;padding:8px 12px}
.chiffre .valeur{font-family:${POLICE_TITRE};font-size:18pt;font-weight:600;line-height:1.2}
.puces{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.puce{font-size:9pt;padding:2px 9px;border-radius:999px;background:${c('--couleur-surface-2')}}
.puce.nouveau{background:${c('--couleur-nouveau-fond')};color:${c('--couleur-nouveau')}}
.puce.rouge{background:${c('--meteo-rouge-fond')};color:${c('--meteo-rouge-texte')}}
.code{font-family:ui-monospace,Consolas,monospace;font-size:8.5pt;font-weight:600;padding:1px 6px;border-radius:6px;background:${c('--couleur-accent-doux')};color:${c('--couleur-accent')}}
table{width:100%;border-collapse:collapse;font-size:9.5pt}
th{text-align:left;font-size:7.5pt;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${c('--couleur-texte-doux')};padding:4px 8px 4px 0;border-bottom:1px solid ${c('--couleur-bordure')}}
td{padding:5px 8px 5px 0;border-bottom:1px solid ${c('--couleur-surface-2')};vertical-align:top}
td.date{white-space:nowrap}
.projet{border:1px solid ${c('--couleur-bordure')};border-radius:12px;padding:14px 16px;margin-bottom:10px;break-inside:avoid}
.projet .tete{display:flex;gap:12px;align-items:flex-start}
.projet .tete .titre{flex:1}
.projet .tete .meteo{text-align:right;white-space:nowrap}
.mouvement{font-family:${POLICE_TITRE};font-size:13pt;font-weight:600}
.hausse{color:${c('--delta-hausse')}}
.baisse{color:${c('--delta-baisse')}}
.bloc{margin-top:8px}
.bloc .legende{margin-bottom:2px}
ul.decisions{margin:0;padding:0;list-style:none}
ul.decisions li{padding-left:22px;position:relative;margin-bottom:2px}
ul.decisions li::before{content:"D";position:absolute;left:0;top:1px;font-size:7.5pt;font-weight:600;width:15px;height:15px;line-height:15px;text-align:center;border-radius:4px;background:${c('--couleur-accent-doux')};color:${c('--couleur-accent')}}
.non-traite{font-size:9pt;color:${c('--couleur-texte-faible')};margin-top:6px}
.vide{color:${c('--couleur-texte-faible')};font-style:italic}
.groupe{margin-bottom:12px;break-inside:avoid}
.pied{margin-top:32px;padding-top:10px;border-top:1px solid ${c('--couleur-bordure')};font-size:8.5pt;color:${c('--couleur-texte-faible')}}
`;
}

function tableauActions(lignes: LigneActionCR[], avecStatut = false, avecProjet = true): string {
  if (!lignes.length) return `<p class="vide">Aucune.</p>`;
  return `<table><thead><tr><th>Action</th><th>Responsable</th><th>Échéance</th>${avecProjet ? '<th>Projet</th>' : ''}${avecStatut ? '<th>Statut</th>' : ''}</tr></thead><tbody>${lignes
    .map(
      (l) =>
        `<tr><td>${e(l.libelle)}</td><td>${e(l.responsable)}</td><td class="date">${formaterDate(l.echeance)}</td>${avecProjet ? `<td>${l.projet ? `<span class="code">${e(l.projet)}</span>` : '<span class="faible">—</span>'}</td>` : ''}${avecStatut ? `<td>${LIBELLES_STATUT_ACTION[l.statut]}</td>` : ''}</tr>`,
    )
    .join('')}</tbody></table>`;
}

function section(numero: number, titre: string, corps: string): string {
  return `<section><h2><span class="num">${String(numero).padStart(2, '0')}</span>${e(titre)}</h2>${corps}</section>`;
}

function liste(noms: string[]): string {
  return noms.length ? noms.map(e).join(', ') : '<span class="faible">—</span>';
}

/** Liste en colonnes (une personne par ligne), lisible même à 20 participants ou plus. */
function listeEnColonnes(noms: string[]): string {
  if (!noms.length) return '<span class="faible">—</span>';
  return `<ul class="noms">${noms.map((nom) => `<li>${e(nom)}</li>`).join('')}</ul>`;
}

function mouvement(p: ProjetCR): string {
  const actuel = formaterPourcent(p.avancement);
  if (p.avancementAvant === null || p.avancementAvant === p.avancement) {
    return `<span class="mouvement">${actuel}</span>`;
  }
  const ecart = p.avancement - p.avancementAvant;
  return `<span class="doux">${formaterPourcent(p.avancementAvant)} → </span><span class="mouvement">${actuel}</span> <span class="${ecart > 0 ? 'hausse' : 'baisse'}" style="font-weight:600">${formaterEcart(ecart)}</span>`;
}

function blocTexte(titre: string, texte: string | null): string {
  if (!texte) return '';
  return `<div class="bloc"><div class="legende">${e(titre)}</div><p>${paragraphes(texte)}</p></div>`;
}

function projet(p: ProjetCR): string {
  const meteoAvant =
    p.meteoAvant && p.meteoAvant !== p.meteo
      ? `<div class="faible" style="font-size:8.5pt">avant : ${LIBELLES_METEO[p.meteoAvant].toLowerCase()}</div>`
      : '';
  const glissement =
    p.glissementJours && p.glissementJours > 0
      ? ` <span class="baisse">(+${p.glissementJours} j)</span>`
      : '';
  const fond = p.meteo ? FOND_METEO[p.meteo] : c('--couleur-surface-2');
  return `<article class="projet">
  <div class="tete">
    <div class="titre">
      <div><span class="code">${e(p.code)}</span> <h3 style="display:inline">${e(p.nom)}</h3>${p.nouveau ? ' <span class="puce nouveau">Nouveau</span>' : ''}</div>
      <div class="doux" style="font-size:9pt;margin-top:2px">${[
        p.client,
        p.responsables,
        LIBELLES_STATUT_PROJET[p.statut],
      ]
        .filter(Boolean)
        .map((x) => e(x))
        .join(
          ' · ',
        )}${p.dateFinPrevue ? ` · fin prévue ${formaterDate(p.dateFinPrevue)}${glissement}` : ''}</div>
    </div>
    <div class="meteo"><div>${mouvement(p)}</div><div style="display:inline-block;margin-top:4px;padding:1px 8px;border-radius:999px;background:${fond};font-size:9pt">${meteoTexte(p.meteo)}</div>${meteoAvant}</div>
  </div>
  ${blocTexte('Fait marquant', p.faitMarquant)}
  ${blocTexte('Points abordés', p.pointsAbordes)}
  ${blocTexte('Blocages évoqués', p.blocagesEvoques)}
  ${p.decisions.length ? `<div class="bloc"><div class="legende">Décisions</div><ul class="decisions">${p.decisions.map((d) => `<li>${e(d)}</li>`).join('')}</ul></div>` : ''}
  ${p.actions.length ? `<div class="bloc"><div class="legende">Actions</div>${tableauActions(p.actions, false, false)}</div>` : ''}
  ${p.traite ? '' : '<div class="non-traite">Projet non abordé en séance.</div>'}
</article>`;
}

/**
 * Carte complète seulement pour un projet abordé en séance ou qui a bougé depuis la
 * réunion précédente (avancement, météo, fin prévue, nouveau). Les autres tiennent dans le
 * tableau compact « Autres projets » : le compte rendu reste court.
 */
export function estDetaille(p: ProjetCR): boolean {
  const aUnAvant = p.avancementAvant !== null;
  return (
    p.traite ||
    !!p.pointsAbordes ||
    !!p.blocagesEvoques ||
    p.decisions.length > 0 ||
    p.actions.length > 0 ||
    p.nouveau ||
    (aUnAvant && (p.avancement !== p.avancementAvant || p.meteo !== p.meteoAvant)) ||
    !!p.glissementJours
  );
}

function autresProjets(projets: ProjetCR[]): string {
  if (!projets.length) return '';
  return `<div class="groupe"><h3 style="margin:14px 0 4px">Autres projets, sans changement (${projets.length})</h3><table><thead><tr><th>Projet</th><th>Responsables</th><th style="text-align:right">Avancement</th><th>Météo</th></tr></thead><tbody>${projets
    .map(
      (p) =>
        `<tr><td><span class="code">${e(p.code)}</span> ${e(p.nom)}<div class="doux" style="font-size:8.5pt">${[
          p.client,
          LIBELLES_STATUT_PROJET[p.statut],
          p.dateFinPrevue ? `fin prévue ${formaterDate(p.dateFinPrevue)}` : null,
        ]
          .filter(Boolean)
          .map((x) => e(x))
          .join(
            ' · ',
          )}</div>${p.faitMarquant ? `<div style="font-size:9pt">${paragraphes(p.faitMarquant)}</div>` : ''}</td><td>${e(p.responsables)}</td><td style="text-align:right;white-space:nowrap">${formaterPourcent(p.avancement)}</td><td style="white-space:nowrap">${meteoTexte(p.meteo)}</td></tr>`,
    )
    .join('')}</tbody></table></div>`;
}

export function rendreCompteRendu(contenu: ContenuCompteRendu, options: OptionsRendu): string {
  const { reunion, presences, synthese, actionsPrecedentes } = contenu;
  const brouillon = options.statut === 'BROUILLON';
  const etat = brouillon
    ? '<span class="etat brouillon">Brouillon</span>'
    : `<span class="etat">Version ${options.version}</span>`;
  const sousTitre = [formaterDateLongue(reunion.date), formaterHeure(reunion.date), reunion.lieu]
    .filter(Boolean)
    .map((x) => e(x))
    .join(' · ');
  const total = contenu.projets.length;
  let n = 0;

  const statuts = STATUTS_PROJET.filter((s) => synthese.parStatut[s])
    .map((s) => `${LIBELLES_STATUT_PROJET[s]} : <strong>${synthese.parStatut[s]}</strong>`)
    .join(' · ');

  const corps = [
    section(
      ++n,
      'Participants',
      `<div class="grille">
        <div><div class="legende">Animation</div>${e(reunion.animateur)}</div>
        <div><div class="legende">Secrétariat</div>${reunion.secretaire ? e(reunion.secretaire) : '<span class="faible">—</span>'}</div>
        <div class="large"><div class="legende">Présents (${presences.presents.length})</div>${listeEnColonnes(presences.presents)}</div>
        <div><div class="legende">Excusés (${presences.excuses.length})</div>${liste(presences.excuses)}</div>
        <div><div class="legende">Absents (${presences.absents.length})</div>${liste(presences.absents)}</div>
      </div>${contenu.introduction ? `<p style="margin-top:14px">${paragraphes(contenu.introduction)}</p>` : ''}`,
    ),
    section(
      ++n,
      'Synthèse',
      `<div class="chiffres">
        <div class="chiffre"><div class="legende">Projets</div><div class="valeur">${total}</div></div>
        ${(['VERT', 'ORANGE', 'ROUGE'] as const)
          .map(
            (m) =>
              `<div class="chiffre"><div class="legende">${picto(m, 10)}${LIBELLES_METEO[m]}</div><div class="valeur">${synthese.parMeteo[m]}</div></div>`,
          )
          .join('')}
        ${synthese.parMeteo.SANS ? `<div class="chiffre"><div class="legende">${picto(null, 10)}Sans météo</div><div class="valeur">${synthese.parMeteo.SANS}</div></div>` : ''}
      </div>
      <p class="doux" style="margin-top:10px">${statuts}</p>
      <div class="grille">
        <div><div class="legende">Nouveaux projets</div>${synthese.nouveaux.length ? `<div class="puces">${synthese.nouveaux.map((p) => `<span class="puce nouveau">${e(p.code)} · ${e(p.nom)}</span>`).join('')}</div>` : '<span class="faible">Aucun</span>'}</div>
        <div><div class="legende">Passés au rouge</div>${synthese.passesAuRouge.length ? `<div class="puces">${synthese.passesAuRouge.map((p) => `<span class="puce rouge">${e(p.code)} · ${e(p.nom)}</span>`).join('')}</div>` : '<span class="faible">Aucun</span>'}</div>
      </div>`,
    ),
    section(
      ++n,
      actionsPrecedentes.reunionNumero
        ? `Suivi des actions de la réunion n° ${actionsPrecedentes.reunionNumero}`
        : 'Suivi des actions de la réunion précédente',
      actionsPrecedentes.reunionNumero
        ? `<div class="groupe"><h3 style="margin-bottom:4px">Faites (${actionsPrecedentes.faites.length})</h3>${tableauActions(actionsPrecedentes.faites)}</div>
           <div class="groupe"><h3 style="margin-bottom:4px" class="baisse">En retard (${actionsPrecedentes.enRetard.length})</h3>${tableauActions(actionsPrecedentes.enRetard, true)}</div>
           <div class="groupe"><h3 style="margin-bottom:4px">Reportées à la prochaine réunion (${actionsPrecedentes.reportees.length})</h3>${tableauActions(actionsPrecedentes.reportees, true)}</div>`
        : '<p class="vide">Première réunion : pas d’actions précédentes.</p>',
    ),
    section(
      ++n,
      'Projets',
      total
        ? contenu.projets.filter(estDetaille).map(projet).join('') +
            autresProjets(contenu.projets.filter((p) => !estDetaille(p)))
        : '<p class="vide">Aucun projet.</p>',
    ),
    section(
      ++n,
      'Blocages transverses',
      contenu.blocagesTransverses.length
        ? `<table><thead><tr><th>Blocage</th><th>Projets touchés</th></tr></thead><tbody>${contenu.blocagesTransverses
            .map(
              (b) =>
                `<tr><td>${e(b.libelle)}</td><td>${b.projets.map((p) => `<span class="code">${e(p)}</span>`).join(' ')}</td></tr>`,
            )
            .join('')}</tbody></table>`
        : '<p class="vide">Aucun.</p>',
    ),
    section(
      ++n,
      'Points divers',
      (contenu.pointsDivers.length
        ? contenu.pointsDivers
            .map(
              (p) =>
                `<div class="groupe"><h3>${e(p.sujet)}</h3>${p.contenu ? `<p>${paragraphes(p.contenu)}</p>` : ''}</div>`,
            )
            .join('')
        : '<p class="vide">Aucun.</p>') +
        (contenu.decisionsGenerales.length
          ? `<div class="bloc"><div class="legende">Décisions générales</div><ul class="decisions">${contenu.decisionsGenerales.map((d) => `<li>${e(d)}</li>`).join('')}</ul></div>`
          : ''),
    ),
    section(
      ++n,
      `Récapitulatif des nouvelles actions (${contenu.nouvellesActions.length})`,
      tableauActions(contenu.nouvellesActions),
    ),
    section(
      n + 1,
      'Prochaine réunion',
      contenu.prochaineReunion
        ? `<p><strong>Réunion n° ${contenu.prochaineReunion.numero}</strong> · ${e(formaterDateLongue(contenu.prochaineReunion.date))} · ${formaterHeure(contenu.prochaineReunion.date)}${contenu.prochaineReunion.lieu ? ` · ${e(contenu.prochaineReunion.lieu)}` : ''}</p>`
        : '<p class="vide">Pas encore planifiée.</p>',
    ),
  ].join('\n');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Compte rendu · Réunion n° ${reunion.numero}</title>
<style>${styles(options.pourPdf)}</style></head>
<body><div class="page">
<header>
  <div class="marque">${LOGO}<span class="nom">PILOT DPI</span><span class="legende">Département Production &amp; Ingénierie</span>${etat}</div>
  <div class="legende">Compte rendu · réunion n° ${reunion.numero}</div>
  <h1>${e(reunion.titre)}</h1>
  <div class="sous-titre">${sousTitre}</div>
</header>
${corps}
<footer class="pied">Compte rendu de la réunion n° ${reunion.numero}${brouillon ? ' · brouillon, non diffusé' : ` · version ${options.version}`} · généré par PILOT DPI le ${formaterDate(options.genereLe)}</footer>
</div></body></html>`;
}
