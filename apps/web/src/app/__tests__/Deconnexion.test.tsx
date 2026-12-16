import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cleFile } from '../../features/reunions/fileEnregistrement.ts';
import { rendreRoute, simulerApi, utilisateurTest } from '../../test/rendu.tsx';

const MOI = utilisateurTest('COORDINATEUR');

const routes = {
  'GET /auth/moi': { corps: MOI },
  'GET /reunions': { corps: { enCours: null, planifiees: [], passees: [] } },
  'POST /auth/deconnexion': { statut: 204, corps: null },
  'PATCH /reunions/4/projets/P002': { statut: 204, corps: null },
};

/** Simule une coupure réseau pour les envois de notes (le reste de l'API répond). */
function couperLesEnvoisDeNotes() {
  const simule = vi.mocked(fetch);
  const repondre = simule.getMockImplementation()!;
  simule.mockImplementation((entree, init) =>
    init?.method === 'PATCH'
      ? Promise.reject(new TypeError('Failed to fetch'))
      : repondre(entree, init),
  );
}

const seDeconnecter = async () =>
  userEvent.click((await screen.findAllByRole('button', { name: 'Se déconnecter' }))[0]!);

const deconnecte = (appels: { methode: string; url: string }[]) =>
  appels.some((a) => a.methode === 'POST' && a.url.endsWith('/auth/deconnexion'));

describe('Déconnexion et notes de réunion hors ligne', () => {
  beforeEach(() => localStorage.clear());

  it('prévient s’il reste des notes non envoyées, puis vide la file', async () => {
    localStorage.setItem(
      cleFile(MOI.id, 4),
      JSON.stringify({
        '/reunions/4/projets/P001': { traite: true },
        '/reunions/4/projets/P002': { pointsAbordes: 'Report d’un mois' },
        '/reunions/4/projets/P003': { traite: true },
      }),
    );
    const appels = simulerApi(routes);
    couperLesEnvoisDeNotes();
    rendreRoute('/reunions');
    await seDeconnecter();
    expect(await screen.findByText('3 notes ne sont pas encore enregistrées.')).toBeInTheDocument();
    expect(deconnecte(appels)).toBe(false);
    expect(localStorage.getItem(cleFile(MOI.id, 4))).not.toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter quand même' }));
    await waitFor(() => expect(deconnecte(appels)).toBe(true));
    expect(localStorage.getItem(cleFile(MOI.id, 4))).toBeNull();
  });

  it('les notes en attente partent avant la déconnexion, sans avertissement', async () => {
    localStorage.setItem(
      cleFile(MOI.id, 4),
      JSON.stringify({ '/reunions/4/projets/P002': { traite: true } }),
    );
    const appels = simulerApi(routes);
    rendreRoute('/reunions');
    await seDeconnecter();
    await waitFor(() => expect(deconnecte(appels)).toBe(true));
    const envoi = appels.find((a) => a.methode === 'PATCH');
    expect(JSON.parse(String(envoi?.init?.body))).toEqual({ traite: true });
    expect(screen.queryByText(/pas encore enregistrée/)).toBeNull();
    expect(localStorage.getItem(cleFile(MOI.id, 4))).toBeNull();
  });

  it('les notes d’un autre utilisateur ne sont jamais envoyées', async () => {
    localStorage.setItem(
      cleFile('un-autre-compte', 4),
      JSON.stringify({ '/reunions/4/projets/P002': { traite: true } }),
    );
    const appels = simulerApi(routes);
    rendreRoute('/reunions');
    await seDeconnecter();
    await waitFor(() => expect(deconnecte(appels)).toBe(true));
    expect(appels.some((a) => a.methode === 'PATCH')).toBe(false);
    expect(localStorage.getItem(cleFile('un-autre-compte', 4))).not.toBeNull();
  });
});
