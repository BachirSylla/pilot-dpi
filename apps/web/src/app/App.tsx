import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { RouterProvider } from 'react-router';
import { SqueletteListe } from '../components/Etats.tsx';
import { ErreurApi } from '../lib/api.ts';
import { creerRouteur } from './routeur.tsx';

export function creerClientRequetes(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Pas de nouvel essai sur une erreur « métier » (4xx)
        retry: (essais, erreur) =>
          !(erreur instanceof ErreurApi && erreur.statut < 500) && essais < 2,
      },
    },
  });
}

export function App() {
  const [client] = useState(creerClientRequetes);
  const [routeur] = useState(creerRouteur);
  return (
    <QueryClientProvider client={client}>
      <Suspense fallback={<SqueletteListe lignes={3} />}>
        <RouterProvider router={routeur} />
      </Suspense>
    </QueryClientProvider>
  );
}
