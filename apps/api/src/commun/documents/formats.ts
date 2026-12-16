/**
 * Formats des documents produits par l'API (compte rendu, e-mails), identiques à ceux de
 * l'interface (docs/04-regles-metier.md §7) : fuseau Africa/Dakar, espaces insécables.
 */
const FUSEAU = 'Africa/Dakar';
const INSECABLE = ' ';
const FINE = ' ';

const versDate = (iso: string) =>
  iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);

const fmtDate = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: FUSEAU,
});
const fmtDateLongue = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: FUSEAU,
});
const fmtHeure = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: FUSEAU,
});

/** « 15 déc. 2026 » */
export const formaterDate = (iso: string | null | undefined): string =>
  iso ? fmtDate.format(versDate(iso)) : '—';

/** « jeudi 18 décembre 2026 » */
export const formaterDateLongue = (iso: string): string => fmtDateLongue.format(versDate(iso));

/** « 10 h 00 » */
export const formaterHeure = (iso: string): string =>
  fmtHeure.format(new Date(iso)).replace(':', `${INSECABLE}h${INSECABLE}`);

/** « 98 % » */
export const formaterPourcent = (valeur: number): string => `${valeur}${FINE}%`;

/** « +18 » ou « −5 » (signe moins typographique) ; null si nul */
export const formaterEcart = (valeur: number): string =>
  valeur > 0 ? `+${valeur}` : `−${Math.abs(valeur)}`;
