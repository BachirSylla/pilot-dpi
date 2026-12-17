/** Caractères sans ambiguïté à la lecture (ni 0/O, ni 1/l/I) : le mot de passe est dicté ou recopié. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/** Mot de passe temporaire aléatoire (12 caractères, au-dessus des 10 exigés par F9). */
export function genererMotDePasse(longueur = 12): string {
  const octets = crypto.getRandomValues(new Uint32Array(longueur));
  return Array.from(octets, (o) => ALPHABET[o % ALPHABET.length]).join('');
}
