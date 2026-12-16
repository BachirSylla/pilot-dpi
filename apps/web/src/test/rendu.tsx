import type { UtilisateurConnecte } from '@pilot-dpi/contrats';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { Suspense } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { creerClientRequetes } from '../app/App.tsx';
import { routes } from '../app/routeur.tsx';

type Reponse = { statut?: number; corps: unknown };
export type RoutesApi = Record<string, Reponse | ((init?: RequestInit) => Reponse)>;

export const utilisateurTest = (role: UtilisateurConnecte['role']): UtilisateurConnecte => ({
  id: '00000000-0000-4000-8000-000000000001',
  prenom: 'Mariama',
  nom: 'Diouf',
  email: 'mariama.diouf@pilot-dpi.test',
  role,
  doitChangerMotDePasse: false,
});

/**
 * Simule l'API : clé « METHODE /chemin » (sans la query string), réponse ou fonction.
 * Toute route non prévue répond 404, pour que les tests restent explicites.
 */
export function simulerApi(routesApi: RoutesApi) {
  const appels: { methode: string; url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((entree: string, init?: RequestInit) => {
      const url = new URL(String(entree), 'http://localhost');
      const methode = init?.method ?? 'GET';
      appels.push({ methode, url: url.pathname + url.search, init });
      const chemin = url.pathname.replace(/^\/api\/v1/, '');
      const prevue = routesApi[`${methode} ${chemin}`];
      const { statut = 200, corps } =
        typeof prevue === 'function'
          ? prevue(init)
          : (prevue ?? {
              statut: 404,
              corps: { statut: 404, code: 'INTROUVABLE', message: 'Absent' },
            });
      return Promise.resolve(
        new Response(statut === 204 ? null : JSON.stringify(corps), {
          status: statut,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
  return appels;
}

export function rendreRoute(chemin: string) {
  const routeur = createMemoryRouter(routes, { initialEntries: [chemin] });
  return render(
    <QueryClientProvider client={creerClientRequetes()}>
      <Suspense fallback={null}>
        <RouterProvider router={routeur} />
      </Suspense>
    </QueryClientProvider>,
  );
}
