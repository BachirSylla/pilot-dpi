import type {
  ActionDetail,
  BilanCloture,
  ChangerPresence,
  CreerActionReunion,
  CreerDecision,
  CreerPointDivers,
  DecisionDetail,
  ListeReunions,
  ModifierReunion,
  PlanifierReunion,
  PointDiversDetail,
  ReunionDetail,
  SeanceReunion,
} from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

export const cleSeance = (numero: number) => ['reunions', 'seance', numero] as const;

export function useReunions() {
  return useQuery({
    queryKey: ['reunions', 'liste'],
    queryFn: () => appelApi<ListeReunions>('/reunions'),
  });
}

export function useReunion(numero: number) {
  return useQuery({
    queryKey: ['reunions', 'detail', numero],
    queryFn: () => appelApi<ReunionDetail>(`/reunions/${numero}`),
  });
}

/** Tout l'écran de réunion. Relu régulièrement pour suivre les fiches mises à jour en séance. */
export function useSeance(numero: number) {
  return useQuery({
    queryKey: cleSeance(numero),
    queryFn: () => appelApi<SeanceReunion>(`/reunions/${numero}/seance`),
    refetchInterval: (requete) =>
      requete.state.data?.reunion.statut === 'EN_COURS' ? 60_000 : false,
  });
}

/** Après une écriture : la liste et la réunion sont relues. */
function useRafraichir(numero?: number) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['reunions'] });
    void client.invalidateQueries({ queryKey: ['actions'] });
    if (numero !== undefined) void client.invalidateQueries({ queryKey: cleSeance(numero) });
  };
}

export function usePlanifierReunion() {
  const rafraichir = useRafraichir();
  return useMutation({
    mutationFn: (donnees: PlanifierReunion) =>
      appelApi<ReunionDetail>('/reunions', { methode: 'POST', corps: donnees }),
    onSuccess: rafraichir,
  });
}

export function useModifierReunion(numero: number) {
  const rafraichir = useRafraichir(numero);
  return useMutation({
    mutationFn: (donnees: ModifierReunion) =>
      appelApi<ReunionDetail>(`/reunions/${numero}`, { methode: 'PATCH', corps: donnees }),
    onSuccess: rafraichir,
  });
}

export function useParticipants(numero: number) {
  const client = useQueryClient();
  const rafraichir = (reunion: ReunionDetail) => {
    client.setQueryData(['reunions', 'detail', numero], reunion);
    client.setQueryData<SeanceReunion>(cleSeance(numero), (s) => (s ? { ...s, reunion } : s));
    void client.invalidateQueries({ queryKey: ['reunions', 'liste'] });
  };
  return {
    presence: useMutation({
      mutationFn: ({ utilisateurId, presence }: ChangerPresence & { utilisateurId: string }) =>
        appelApi<ReunionDetail>(`/reunions/${numero}/participants/${utilisateurId}/presence`, {
          methode: 'PUT',
          corps: { presence },
        }),
      onSuccess: rafraichir,
    }),
    ajouter: useMutation({
      mutationFn: (utilisateurId: string) =>
        appelApi<ReunionDetail>(`/reunions/${numero}/participants`, {
          methode: 'POST',
          corps: { utilisateurId },
        }),
      onSuccess: rafraichir,
    }),
    retirer: useMutation({
      mutationFn: (utilisateurId: string) =>
        appelApi<ReunionDetail>(`/reunions/${numero}/participants/${utilisateurId}`, {
          methode: 'DELETE',
        }),
      onSuccess: rafraichir,
    }),
  };
}

export function useOuvrirReunion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (numero: number) =>
      appelApi<SeanceReunion>(`/reunions/${numero}/ouverture`, { methode: 'POST' }),
    onSuccess: (seance) => {
      client.setQueryData(cleSeance(seance.reunion.numero), seance);
      void client.invalidateQueries({ queryKey: ['reunions', 'liste'] });
    },
  });
}

/** Saisie en séance : décisions, actions, points divers, ordre, clôture. */
export function useSaisieSeance(numero: number) {
  const client = useQueryClient();
  const rafraichir = useRafraichir(numero);
  const base = `/reunions/${numero}`;
  return {
    reordonner: useMutation({
      mutationFn: (codes: string[]) =>
        appelApi<SeanceReunion>(`${base}/ordre`, { methode: 'PUT', corps: { codes } }),
      onSuccess: (seance) => client.setQueryData(cleSeance(numero), seance),
    }),
    creerDecision: useMutation({
      mutationFn: (donnees: CreerDecision) =>
        appelApi<DecisionDetail>(`${base}/decisions`, { methode: 'POST', corps: donnees }),
      onSuccess: rafraichir,
    }),
    supprimerDecision: useMutation({
      mutationFn: (id: string) => appelApi<void>(`${base}/decisions/${id}`, { methode: 'DELETE' }),
      onSuccess: rafraichir,
    }),
    creerAction: useMutation({
      mutationFn: (donnees: CreerActionReunion) =>
        appelApi<ActionDetail>(`${base}/actions`, { methode: 'POST', corps: donnees }),
      onSuccess: rafraichir,
    }),
    supprimerAction: useMutation({
      mutationFn: (id: string) => appelApi<void>(`${base}/actions/${id}`, { methode: 'DELETE' }),
      onSuccess: rafraichir,
    }),
    creerPointDivers: useMutation({
      mutationFn: (donnees: CreerPointDivers) =>
        appelApi<PointDiversDetail>(`${base}/points-divers`, { methode: 'POST', corps: donnees }),
      onSuccess: rafraichir,
    }),
    supprimerPointDivers: useMutation({
      mutationFn: (id: string) =>
        appelApi<void>(`${base}/points-divers/${id}`, { methode: 'DELETE' }),
      onSuccess: rafraichir,
    }),
    cloturer: useMutation({
      mutationFn: () => appelApi<BilanCloture>(`${base}/cloture`, { methode: 'POST' }),
      onSuccess: rafraichir,
    }),
  };
}
