import type {
  ClientResume,
  CreerJalon,
  CreerProjet,
  CreerRisque,
  JalonDetail,
  MajFiche,
  ModifierJalon,
  ModifierProjet,
  ModifierRisque,
  Page,
  ProjetDetail,
  ProjetResume,
  ResponsablesProjet,
  RisqueDetail,
  UtilisateurResume,
} from '@pilot-dpi/contrats';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, chaineRequete, URL_API } from '../../lib/api.ts';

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

/** Export Excel de la liste (F10) : mêmes filtres et même tri, sans la pagination. */
export function urlExport(params: URLSearchParams): string {
  const filtres = new URLSearchParams(params);
  filtres.delete('page');
  const requete = filtres.toString();
  return `${URL_API}/export/projets${requete ? `?${requete}` : ''}`;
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

// -----------------------------------------------------------------------------
// Écritures (étape 2)
// -----------------------------------------------------------------------------

/** Après une écriture : la fiche, la liste et l'historique sont relus. */
function useRafraichirProjet(code: string) {
  const client = useQueryClient();
  return (projet?: ProjetDetail) => {
    if (projet) client.setQueryData(['projets', 'detail', code], projet);
    void client.invalidateQueries({ queryKey: ['projets'] });
    void client.invalidateQueries({ queryKey: ['historique', code] });
    void client.invalidateQueries({ queryKey: ['blocages'] });
  };
}

/** Création d'un projet par le coordinateur (F1) : le code est attribué par l'API. */
export function useCreerProjet() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (projet: CreerProjet) =>
      appelApi<ProjetDetail>('/projets', { methode: 'POST', corps: projet }),
    onSuccess: (projet) => {
      client.setQueryData(['projets', 'detail', projet.code], projet);
      void client.invalidateQueries({ queryKey: ['projets'] });
    },
  });
}

export function useMajFiche(code: string) {
  const rafraichir = useRafraichirProjet(code);
  return useMutation({
    mutationFn: (fiche: MajFiche) =>
      appelApi<ProjetDetail>(`/projets/${code}/fiche`, { methode: 'PUT', corps: fiche }),
    onSuccess: rafraichir,
  });
}

/** « Rien de nouveau » */
export function useValiderFiche(code: string) {
  const rafraichir = useRafraichirProjet(code);
  return useMutation({
    mutationFn: () =>
      appelApi<ProjetDetail>(`/projets/${code}/fiche/validation`, { methode: 'POST' }),
    onSuccess: rafraichir,
  });
}

export function useModifierProjet(code: string) {
  const rafraichir = useRafraichirProjet(code);
  return useMutation({
    mutationFn: (donnees: ModifierProjet) =>
      appelApi<ProjetDetail>(`/projets/${code}`, { methode: 'PATCH', corps: donnees }),
    onSuccess: rafraichir,
  });
}

export function useDefinirResponsables(code: string) {
  const rafraichir = useRafraichirProjet(code);
  return useMutation({
    mutationFn: (donnees: ResponsablesProjet) =>
      appelApi<ProjetDetail>(`/projets/${code}/responsables`, { methode: 'PUT', corps: donnees }),
    onSuccess: rafraichir,
  });
}

/** Jalons et risques : création, modification, suppression. */
export function useSuivi(code: string) {
  const rafraichir = useRafraichirProjet(code);
  const options = { onSuccess: () => rafraichir() };
  return {
    creerJalon: useMutation({
      mutationFn: (j: CreerJalon) =>
        appelApi<JalonDetail>(`/projets/${code}/jalons`, { methode: 'POST', corps: j }),
      ...options,
    }),
    modifierJalon: useMutation({
      mutationFn: ({ id, ...j }: ModifierJalon & { id: string }) =>
        appelApi<JalonDetail>(`/jalons/${id}`, { methode: 'PATCH', corps: j }),
      ...options,
    }),
    supprimerJalon: useMutation({
      mutationFn: (id: string) => appelApi<void>(`/jalons/${id}`, { methode: 'DELETE' }),
      ...options,
    }),
    creerRisque: useMutation({
      mutationFn: (r: CreerRisque) =>
        appelApi<RisqueDetail>(`/projets/${code}/risques`, { methode: 'POST', corps: r }),
      ...options,
    }),
    modifierRisque: useMutation({
      mutationFn: ({ id, ...r }: ModifierRisque & { id: string }) =>
        appelApi<RisqueDetail>(`/risques/${id}`, { methode: 'PATCH', corps: r }),
      ...options,
    }),
    supprimerRisque: useMutation({
      mutationFn: (id: string) => appelApi<void>(`/risques/${id}`, { methode: 'DELETE' }),
      ...options,
    }),
  };
}
