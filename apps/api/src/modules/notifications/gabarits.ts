import { formaterDate, formaterDateLongue, formaterHeure } from '../../commun/documents/formats.js';
import { c, echapper as e, paragraphes } from '../../commun/documents/jetons.js';
import { LIBELLES_TYPE_ALERTE, type TypeAlerte } from '@pilot-dpi/contrats';

/**
 * Gabarits des e-mails (F8) : HTML simple, en tableaux et styles en ligne pour les
 * messageries, lisible sur mobile, avec un lien direct vers l'écran concerné.
 */
export interface EmailRendu {
  sujet: string;
  contenu: string;
}

const POLICE = "'Segoe UI', Arial, Helvetica, sans-serif";

function miseEnPage(options: {
  titre: string;
  avant: string;
  corps?: string;
  bouton: { libelle: string; url: string };
  apres?: string;
}): string {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(options.titre)}</title></head>
<body style="margin:0;padding:0;background:${c('--couleur-fond')};font-family:${POLICE};color:${c('--couleur-texte')}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c('--couleur-fond')}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${c('--couleur-surface')};border:1px solid ${c('--couleur-bordure')};border-radius:16px">
<tr><td style="padding:20px 28px 0 28px;font-size:13px;font-weight:700;letter-spacing:0.02em">
<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c('--couleur-navigation')};margin-right:8px"></span>PILOT DPI</td></tr>
<tr><td style="padding:16px 28px 0 28px"><h1 style="margin:0;font-size:22px;line-height:1.25;font-weight:700">${e(options.titre)}</h1></td></tr>
<tr><td style="padding:12px 28px 0 28px;font-size:15px;line-height:1.55">${options.avant}</td></tr>
${options.corps ? `<tr><td style="padding:16px 28px 0 28px;font-size:14px;line-height:1.5">${options.corps}</td></tr>` : ''}
<tr><td style="padding:22px 28px 0 28px"><a href="${e(options.bouton.url)}" style="display:inline-block;background:${c('--couleur-accent')};color:${c('--couleur-texte-inverse')};text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px">${e(options.bouton.libelle)}</a></td></tr>
${options.apres ? `<tr><td style="padding:16px 28px 0 28px;font-size:14px;line-height:1.5;color:${c('--couleur-texte-doux')}">${options.apres}</td></tr>` : ''}
<tr><td style="padding:24px 28px 22px 28px;font-size:12px;line-height:1.5;color:${c('--couleur-texte-faible')};border-top:1px solid ${c('--couleur-surface-2')}">Message automatique de PILOT DPI, l’outil de pilotage des projets du DPI. Merci de ne pas y répondre.</td></tr>
</table></td></tr></table></body></html>`;
}

const ligne = (gauche: string, droite: string, couleurDroite = c('--couleur-texte-doux')) =>
  `<tr><td style="padding:8px 0;border-bottom:1px solid ${c('--couleur-surface-2')}">${gauche}</td><td align="right" style="padding:8px 0 8px 12px;border-bottom:1px solid ${c('--couleur-surface-2')};white-space:nowrap;color:${couleurDroite};font-size:13px">${droite}</td></tr>`;
const tableau = (lignes: string[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes.join('')}</table>`;
const code = (texte: string) =>
  `<span style="font-family:Consolas,monospace;font-size:12px;font-weight:600;padding:1px 6px;border-radius:6px;background:${c('--couleur-accent-doux')};color:${c('--couleur-accent')}">${e(texte)}</span>`;

const quand = (date: string) => `${formaterDateLongue(date)} à ${formaterHeure(date)}`;

export interface ReunionPourEmail {
  numero: number;
  titre: string;
  date: string;
  lieu: string | null;
  ordreDuJour: string | null;
}

export function gabaritInvitation(donnees: {
  prenom: string;
  reunion: ReunionPourEmail;
  reprogrammee: boolean;
  lien: string;
}): EmailRendu {
  const { reunion } = donnees;
  const titre = donnees.reprogrammee
    ? `Réunion n° ${reunion.numero} déplacée`
    : `Réunion n° ${reunion.numero} planifiée`;
  return {
    sujet: `${titre} · ${formaterDate(reunion.date)}`,
    contenu: miseEnPage({
      titre,
      avant: `Bonjour ${e(donnees.prenom)},<br><br>La ${e(reunion.titre.toLowerCase())} n° ${reunion.numero} ${donnees.reprogrammee ? 'a lieu désormais' : 'aura lieu'} le <strong>${e(quand(reunion.date))}</strong>${reunion.lieu ? `, ${e(reunion.lieu)}` : ''}.`,
      corps: reunion.ordreDuJour
        ? `<div style="font-size:11px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${c('--couleur-texte-doux')};margin-bottom:4px">Ordre du jour</div>${paragraphes(reunion.ordreDuJour)}`
        : undefined,
      bouton: { libelle: 'Voir mes projets', url: donnees.lien },
      apres:
        'Pensez à mettre à jour vos fiches projet avant la réunion : c’est ce qui sera affiché en séance.',
    }),
  };
}

export function gabaritRappel(donnees: {
  prenom: string;
  reunion: ReunionPourEmail;
  projets: { code: string; nom: string; ficheAJour: boolean }[];
  lien: string;
}): EmailRendu {
  const aMettreAJour = donnees.projets.filter((p) => !p.ficheAJour).length;
  const pluriel = aMettreAJour > 1;
  return {
    sujet: `${aMettreAJour} fiche${pluriel ? 's' : ''} à mettre à jour avant la réunion du ${formaterDate(donnees.reunion.date)}`,
    contenu: miseEnPage({
      titre: `${aMettreAJour} fiche${pluriel ? 's' : ''} à mettre à jour`,
      avant: `Bonjour ${e(donnees.prenom)},<br><br>La réunion n° ${donnees.reunion.numero} a lieu le <strong>${e(quand(donnees.reunion.date))}</strong>. Voici où en sont vos projets :`,
      corps: tableau(
        [...donnees.projets]
          .sort((a, b) => Number(a.ficheAJour) - Number(b.ficheAJour))
          .map((p) =>
            ligne(
              `${code(p.code)} ${e(p.nom)}`,
              p.ficheAJour ? 'À jour' : '<strong>À mettre à jour</strong>',
              p.ficheAJour ? c('--meteo-vert-texte') : c('--meteo-orange-texte'),
            ),
          ),
      ),
      bouton: { libelle: 'Mettre à jour mes fiches', url: donnees.lien },
      apres: 'Une fiche sans changement se valide en un clic avec « Rien de nouveau ».',
    }),
  };
}

export type MotifRelance = 'BIENTOT' | 'ECHUE' | 'EN_RETARD';

export function gabaritRelance(donnees: {
  prenom: string;
  actions: { libelle: string; echeance: string; projet: string | null; motif: MotifRelance }[];
  lien: string;
}): EmailRendu {
  const enRetard = donnees.actions.filter((a) => a.motif !== 'BIENTOT').length;
  const total = donnees.actions.length;
  const sujet = enRetard
    ? `${enRetard} action${enRetard > 1 ? 's' : ''} en retard`
    : `${total} action${total > 1 ? 's' : ''} à échéance bientôt`;
  const motif: Record<MotifRelance, [string, string]> = {
    BIENTOT: ['échéance le', c('--couleur-texte-doux')],
    ECHUE: ['échue le', c('--meteo-rouge-texte')],
    EN_RETARD: ['en retard depuis le', c('--meteo-rouge-texte')],
  };
  return {
    sujet,
    contenu: miseEnPage({
      titre: sujet,
      avant: `Bonjour ${e(donnees.prenom)},<br><br>${total > 1 ? 'Ces actions vous attendent' : 'Cette action vous attend'} :`,
      corps: tableau(
        [...donnees.actions]
          .sort((a, b) => a.echeance.localeCompare(b.echeance))
          .map((a) =>
            ligne(
              `${a.projet ? `${code(a.projet)} ` : ''}${e(a.libelle)}`,
              `${motif[a.motif][0]} ${formaterDate(a.echeance)}`,
              motif[a.motif][1],
            ),
          ),
      ),
      bouton: { libelle: 'Ouvrir mes actions', url: donnees.lien },
      apres: 'Une action terminée se coche directement dans « Mes actions ».',
    }),
  };
}

export function gabaritCompteRendu(donnees: {
  prenom: string;
  numero: number;
  date: string;
  version: number;
  nomFichier: string;
  lien: string;
}): EmailRendu {
  const correction = donnees.version > 1;
  const titre = `Compte rendu de la réunion n° ${donnees.numero}${correction ? ` · version ${donnees.version}` : ''}`;
  return {
    sujet: `${titre} du ${formaterDate(donnees.date)}`,
    contenu: miseEnPage({
      titre,
      avant: `Bonjour ${e(donnees.prenom)},<br><br>${correction ? 'Une version corrigée du compte rendu' : 'Le compte rendu'} de la réunion du ${e(formaterDateLongue(donnees.date))} est disponible. Vous le trouverez en pièce jointe (${e(donnees.nomFichier)}) et dans l’application.`,
      bouton: { libelle: 'Lire le compte rendu', url: donnees.lien },
      apres: 'Vos nouvelles actions sont aussi dans « Mes actions ».',
    }),
  };
}

export function gabaritAlertes(donnees: {
  prenom: string;
  alertes: { type: TypeAlerte; message: string; projet: string | null; action: string | null }[];
  lien: string;
}): EmailRendu {
  const n = donnees.alertes.length;
  const sujet = `${n} nouvelle${n > 1 ? 's' : ''} alerte${n > 1 ? 's' : ''} critique${n > 1 ? 's' : ''}`;
  return {
    sujet,
    contenu: miseEnPage({
      titre: sujet,
      avant: `Bonjour ${e(donnees.prenom)},<br><br>Depuis hier, ${n > 1 ? 'ces alertes sont passées' : 'cette alerte est passée'} au niveau critique :`,
      corps: tableau(
        donnees.alertes.map((a) =>
          ligne(
            `${a.projet ? `${code(a.projet)} ` : ''}${e(a.action ?? LIBELLES_TYPE_ALERTE[a.type])}`,
            e(a.message),
            c('--meteo-rouge-texte'),
          ),
        ),
      ),
      bouton: { libelle: 'Voir les alertes', url: donnees.lien },
      apres:
        'Une alerte se résout d’elle-même quand sa cause disparaît. Vous pouvez aussi l’ignorer en donnant un motif.',
    }),
  };
}
