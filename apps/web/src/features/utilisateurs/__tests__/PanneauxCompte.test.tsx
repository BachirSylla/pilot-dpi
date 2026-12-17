import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('COORDINATEUR');
const KHADY = {
  id: '00000000-0000-4000-8000-0000000000b3',
  prenom: 'Khady',
  nom: 'Ndiaye',
  email: 'khady.ndiaye@pilot-dpi.test',
  role: 'MEMBRE' as const,
  actif: true,
  telephone: null,
  derniereConnexion: null,
};
const corpsDe = (appels: ReturnType<typeof simulerApi>, url: string) =>
  JSON.parse(String(appels.find((a) => a.methode === 'POST' && a.url === url)!.init!.body));

describe('Administration · comptes (F9)', () => {
  it('crée un compte avec un mot de passe temporaire généré, affiché une fois', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: MOI },
      'GET /utilisateurs': { corps: [{ ...KHADY, id: MOI.id, prenom: 'Mariama', nom: 'Diouf' }] },
      'POST /utilisateurs': (init) => ({
        statut: 201,
        corps: { ...KHADY, ...JSON.parse(String(init?.body)), id: crypto.randomUUID() },
      }),
    });
    rendreRoute('/administration/utilisateurs');
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau compte/ }));

    const motDePasse = (screen.getByLabelText('Mot de passe temporaire') as HTMLInputElement).value;
    expect(motDePasse).toMatch(/^[A-Za-z2-9]{12}$/);

    await userEvent.type(screen.getByLabelText('Prénom'), 'Ndeye');
    await userEvent.type(screen.getByLabelText('Nom'), 'Gaye');
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'Ndeye.Gaye@pilot-dpi.test');
    await userEvent.selectOptions(screen.getByLabelText('Rôle'), 'RESPONSABLE');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));

    expect(await screen.findByText('Compte de Ndeye GAYE créé.')).toBeInTheDocument();
    expect(screen.getByText(motDePasse)).toBeInTheDocument();
    expect(corpsDe(appels, '/api/v1/utilisateurs')).toEqual({
      prenom: 'Ndeye',
      nom: 'Gaye',
      email: 'ndeye.gaye@pilot-dpi.test',
      role: 'RESPONSABLE',
      motDePasseTemporaire: motDePasse,
    });
  });

  it('réinitialise le mot de passe d’un compte', async () => {
    const url = `/api/v1/utilisateurs/${KHADY.id}/reinitialiser-mot-de-passe`;
    const appels = simulerApi({
      'GET /auth/moi': { corps: MOI },
      'GET /utilisateurs': { corps: [KHADY] },
      [`POST /utilisateurs/${KHADY.id}/reinitialiser-mot-de-passe`]: { statut: 204, corps: null },
    });
    rendreRoute('/administration/utilisateurs');
    const ligne = await screen.findByRole('row', { name: /Khady NDIAYE/ });
    await userEvent.click(
      within(ligne).getByRole('button', { name: 'Réinitialiser le mot de passe de Khady NDIAYE' }),
    );
    const champ = screen.getByLabelText('Nouveau mot de passe temporaire');
    await userEvent.clear(champ);
    await userEvent.type(champ, 'Provisoire-2027');
    await userEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));

    expect(await screen.findByText('Mot de passe réinitialisé.')).toBeInTheDocument();
    await waitFor(() =>
      expect(corpsDe(appels, url)).toEqual({ motDePasseTemporaire: 'Provisoire-2027' }),
    );
  });
});
