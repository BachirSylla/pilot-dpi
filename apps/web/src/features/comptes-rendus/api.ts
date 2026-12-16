import type { CompteRenduDetail, ContenuCompteRendu } from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, appelApiTexte, URL_API } from '../../lib/api.ts';

const cle = (numero: number) => ['comptes-rendus', numero] as const;

export function useCompteRendu(numero: number) {
  return useQuery({
    queryKey: cle(numero),
    queryFn: () => appelApi<CompteRenduDetail>(`/reunions/${numero}/compte-rendu`),
    retry: false,
  });
}

/** Aperçu : le HTML du gabarit unique (le même que le PDF). */
export function useApercuCompteRendu(numero: number, version: string | undefined) {
  return useQuery({
    queryKey: [...cle(numero), 'apercu', version],
    queryFn: () => appelApiTexte(`/reunions/${numero}/compte-rendu/apercu`),
    enabled: version !== undefined,
    staleTime: Infinity,
  });
}

export const urlPdf = (numero: number) => `${URL_API}/reunions/${numero}/compte-rendu/pdf`;

function useEnregistrer<T>(numero: number, appel: (donnees: T) => Promise<CompteRenduDetail>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: appel,
    onSuccess: (cr) => {
      client.setQueryData(cle(numero), cr);
      void client.invalidateQueries({ queryKey: [...cle(numero), 'apercu'] });
    },
  });
}

export function useCorrigerCompteRendu(numero: number) {
  return useEnregistrer(numero, (contenu: ContenuCompteRendu) =>
    appelApi<CompteRenduDetail>(`/reunions/${numero}/compte-rendu`, {
      methode: 'PUT',
      corps: { contenu },
    }),
  );
}

export function useDiffuserCompteRendu(numero: number) {
  return useEnregistrer(numero, () =>
    appelApi<CompteRenduDetail>(`/reunions/${numero}/compte-rendu/diffusion`, { methode: 'POST' }),
  );
}
