import { type ReponseErreur, ReponseErreurSchema } from '@pilot-dpi/contrats';

/** Même origine en test et en production (`/api/v1`) ; l'API locale en développement. */
export const URL_API = import.meta.env.VITE_URL_API ?? '/api/v1';

/** Erreur renvoyée par l'API, au format unique. */
export class ErreurApi extends Error {
  constructor(readonly reponse: ReponseErreur) {
    super(reponse.message);
    this.name = 'ErreurApi';
  }

  get statut(): number {
    return this.reponse.statut;
  }
}

/** Messages par champ renvoyés par l'API (`details`), pour les afficher sous les champs. */
export function erreursParChamp(erreur: unknown): Record<string, string> {
  if (!(erreur instanceof ErreurApi)) return {};
  const champs: Record<string, string> = {};
  for (const d of erreur.reponse.details ?? []) {
    if (d.champ && !champs[d.champ]) champs[d.champ] = d.message;
  }
  return champs;
}

export function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurApi) return erreur.message;
  if (erreur instanceof TypeError) {
    return 'Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.';
  }
  return 'Une erreur inattendue est survenue. Réessayez.';
}

type Corps = Record<string, unknown> | FormData;

/** Appel de l'API : cookie de session, en-tête anti-CSRF, erreurs typées. */
export async function appelApi<T>(
  chemin: string,
  options: { methode?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; corps?: Corps } = {},
): Promise<T> {
  const { methode = 'GET', corps } = options;
  const enTetes: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
  if (corps && !(corps instanceof FormData)) enTetes['Content-Type'] = 'application/json';

  const reponse = await fetch(`${URL_API}${chemin}`, {
    method: methode,
    credentials: 'include',
    headers: enTetes,
    body: corps instanceof FormData ? corps : corps ? JSON.stringify(corps) : undefined,
  });

  if (reponse.status === 204) return undefined as T;
  const donnees: unknown = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    const erreur = ReponseErreurSchema.safeParse(donnees);
    throw new ErreurApi(
      erreur.success
        ? erreur.data
        : {
            statut: reponse.status,
            code: 'ERREUR_INTERNE',
            message: 'Réponse inattendue du serveur.',
          },
    );
  }
  return donnees as T;
}

/** Réponse texte (aperçu HTML du compte rendu), mêmes erreurs que `appelApi`. */
export async function appelApiTexte(chemin: string): Promise<string> {
  const reponse = await fetch(`${URL_API}${chemin}`, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (reponse.ok) return reponse.text();
  const erreur = ReponseErreurSchema.safeParse(await reponse.json().catch(() => null));
  throw new ErreurApi(
    erreur.success
      ? erreur.data
      : {
          statut: reponse.status,
          code: 'ERREUR_INTERNE',
          message: 'Réponse inattendue du serveur.',
        },
  );
}

/** Paramètres d'URL sans les valeurs vides. */
export function chaineRequete(parametres: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur !== undefined && valeur !== '') p.set(cle, String(valeur));
  }
  const texte = p.toString();
  return texte ? `?${texte}` : '';
}
