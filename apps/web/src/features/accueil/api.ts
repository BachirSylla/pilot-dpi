import type { ResultatRelanceFiches, TableauDeBord } from '@pilot-dpi/contrats';
import { useMutation, useQuery } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

export function useTableauDeBord() {
  return useQuery({
    queryKey: ['tableau-de-bord'],
    queryFn: () => appelApi<TableauDeBord>('/tableau-de-bord'),
    // Les alertes sont recalculées après chaque changement et toutes les heures
    refetchInterval: 5 * 60_000,
  });
}

export function useRelancerRetardataires() {
  return useMutation({
    mutationFn: (numero: number) =>
      appelApi<ResultatRelanceFiches>(`/reunions/${numero}/relance-fiches`, { methode: 'POST' }),
  });
}
