/** Écart en jours entre deux dates `AAAA-MM-JJ` (fin prévue repoussée : positif). */
export function ecartJours(
  avant: string | null | undefined,
  apres: string | null | undefined,
): number | null {
  if (!avant || !apres) return null;
  const jours = Math.round((Date.parse(apres) - Date.parse(avant)) / 86_400_000);
  return jours || null;
}
