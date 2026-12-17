import type {
  CreerUtilisateur,
  Desactivation,
  ModifierUtilisateur,
  ResponsabilitesUtilisateur,
  UtilisateurResume,
} from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

export function useResponsabilites(id: string | null) {
  return useQuery({
    queryKey: ['utilisateurs', id, 'responsabilites'],
    queryFn: () => appelApi<ResponsabilitesUtilisateur>(`/utilisateurs/${id}/responsabilites`),
    enabled: !!id,
  });
}

/** Après un changement de compte, projets et actions peuvent avoir changé de responsable. */
function useToutRafraichir() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      ['utilisateurs', 'projets', 'actions'].map((cle) =>
        client.invalidateQueries({ queryKey: [cle] }),
      ),
    );
}

export function useModifierUtilisateur() {
  const rafraichir = useToutRafraichir();
  return useMutation({
    mutationFn: ({ id, ...donnees }: ModifierUtilisateur & { id: string }) =>
      appelApi<UtilisateurResume>(`/utilisateurs/${id}`, { methode: 'PATCH', corps: donnees }),
    onSuccess: rafraichir,
  });
}

export function useDesactiverUtilisateur() {
  const rafraichir = useToutRafraichir();
  return useMutation({
    mutationFn: ({ id, ...donnees }: Desactivation & { id: string }) =>
      appelApi<void>(`/utilisateurs/${id}/desactivation`, { methode: 'POST', corps: donnees }),
    onSuccess: rafraichir,
  });
}

export function useCreerUtilisateur() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (compte: CreerUtilisateur) =>
      appelApi<UtilisateurResume>('/utilisateurs', { methode: 'POST', corps: compte }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['utilisateurs'] }),
  });
}

/** Mot de passe temporaire : la personne devra le changer à sa prochaine connexion (F9). */
export function useReinitialiserMotDePasse() {
  return useMutation({
    mutationFn: ({ id, motDePasseTemporaire }: { id: string; motDePasseTemporaire: string }) =>
      appelApi<void>(`/utilisateurs/${id}/reinitialiser-mot-de-passe`, {
        methode: 'POST',
        corps: { motDePasseTemporaire },
      }),
  });
}
