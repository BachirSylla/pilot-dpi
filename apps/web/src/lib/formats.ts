/**
 * Formats d'affichage (docs/04-regles-metier.md §7). Fuseau Africa/Dakar.
 * Les espaces sont insécables (U+00A0 ou U+202F) pour ne pas couper « 98 % ».
 */
const FUSEAU = 'Africa/Dakar';
const ESPACE_INSECABLE = '\u00a0';
/** Espace fine insécable avant « % » : une espace normale fait un trou en police mono. */
const ESPACE_FINE = '\u202f';

const formatDate = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: FUSEAU,
});

/** `2026-12-15` ou un horodatage ISO → « 15 déc. 2026 ». */
export function formaterDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return formatDate.format(date);
}

/** « aujourd’hui », « hier » ou « le 3 déc. 2026 » (jour à Dakar). */
export function formaterJourRelatif(iso: string, maintenant = new Date()): string {
  const jour = dateDuJourIso(0, new Date(iso));
  if (jour === dateDuJourIso(0, maintenant)) return 'aujourd’hui';
  if (jour === dateDuJourIso(-1, maintenant)) return 'hier';
  return `le ${formaterDate(iso)}`;
}

const relatif = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });

/** « il y a 3 jours », « il y a 5 minutes ». */
export function formaterRelatif(iso: string | null | undefined, maintenant = new Date()): string {
  if (!iso) return 'jamais';
  const secondes = Math.round((new Date(iso).getTime() - maintenant.getTime()) / 1000);
  const unites: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  for (const [unite, duree] of unites) {
    if (Math.abs(secondes) >= duree) return relatif.format(Math.round(secondes / duree), unite);
  }
  return 'à l’instant';
}

/** Durée depuis une date, en jours : « aujourd’hui », « 1 j », « 41 j ». */
export function formaterDuree(iso: string, maintenant = new Date()): string {
  const jours = Math.floor((maintenant.getTime() - new Date(iso).getTime()) / 86_400_000);
  return jours <= 0 ? 'aujourd’hui' : `${jours}\u202fj`;
}

/** 98 → « 98 % » (espace fine insécable). */
export function formaterPourcent(valeur: number): string {
  return `${valeur}${ESPACE_FINE}%`;
}

const formatEntier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** 25000000 → « 25 000 000 FCFA ». */
export function formaterMontant(valeur: number | null | undefined): string {
  if (valeur === null || valeur === undefined) return '—';
  return `${formatEntier.format(valeur)}${ESPACE_INSECABLE}FCFA`;
}

/** Écart avec le vrai signe moins : +18, −4. */
export function formaterEcart(valeur: number): string {
  if (valeur > 0) return `+${valeur}`;
  if (valeur < 0) return `−${Math.abs(valeur)}`;
  return '0';
}

/** Date du jour `AAAA-MM-JJ` à Dakar, éventuellement décalée de quelques jours. */
export function dateDuJourIso(decalageJours = 0, maintenant = new Date()): string {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU }).format(maintenant);
  if (!decalageJours) return jour;
  const date = new Date(`${jour}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + decalageJours);
  return date.toISOString().slice(0, 10);
}
