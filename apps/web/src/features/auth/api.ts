import type { ChangerMotDePasse, Connexion, UtilisateurConnecte } from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, ErreurApi } from '../../lib/api.ts';

export const CLE_MOI = ['auth', 'moi'] as const;

/** Utilisateur connecté, ou null s'il n'y a pas de session. */
export function useMoi() {
  return useQuery({
    queryKey: CLE_MOI,
    queryFn: async () => {
      try {
        return await appelApi<UtilisateurConnecte>('/auth/moi');
      } catch (erreur) {
        if (erreur instanceof ErreurApi && erreur.statut === 401) return null;
        throw erreur;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useConnexion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (entree: Connexion) =>
      appelApi<UtilisateurConnecte>('/auth/connexion', { methode: 'POST', corps: entree }),
    onSuccess: (utilisateur) => {
      client.clear();
      client.setQueryData(CLE_MOI, utilisateur);
    },
  });
}

export function useChangerMotDePasse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (entree: ChangerMotDePasse) =>
      appelApi<UtilisateurConnecte>('/auth/mot-de-passe', { methode: 'POST', corps: entree }),
    onSuccess: (utilisateur) => client.setQueryData(CLE_MOI, utilisateur),
  });
}

export function useDeconnexion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => appelApi<void>('/auth/deconnexion', { methode: 'POST' }),
    onSettled: () => {
      client.clear();
      client.setQueryData(CLE_MOI, null);
    },
  });
}
