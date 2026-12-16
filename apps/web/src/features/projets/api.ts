import type {
  ClientResume,
  Page,
  ProjetDetail,
  ProjetResume,
  UtilisateurResume,
} from '@pilot-dpi/contrats';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { appelApi, chaineRequete } from '../../lib/api.ts';

export interface FiltresListe {
  recherche?: string;
  statut?: string;
  meteo?: string;
  responsableId?: string;
  clientId?: string;
  aCompleter?: string;
  tri?: string;
  page?: number;
  taille?: number;
}

export function useProjets(filtres: FiltresListe) {
  return useQuery({
    queryKey: ['projets', 'liste', filtres],
    queryFn: () => appelApi<Page<ProjetResume>>(`/projets${chaineRequete({ ...filtres })}`),
    placeholderData: keepPreviousData,
  });
}

export function useProjet(code: string) {
  return useQuery({
    queryKey: ['projets', 'detail', code],
    queryFn: () => appelApi<ProjetDetail>(`/projets/${encodeURIComponent(code)}`),
  });
}

export function useUtilisateurs() {
  return useQuery({
    queryKey: ['utilisateurs'],
    queryFn: () => appelApi<UtilisateurResume[]>('/utilisateurs'),
    staleTime: 5 * 60_000,
  });
}

export function useClients() {
  return useQuery({
    queryKey: ['clients'],
    queryFn: () => appelApi<ClientResume[]>('/clients'),
    staleTime: 5 * 60_000,
  });
}
