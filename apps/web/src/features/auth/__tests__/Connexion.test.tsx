import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const NON_CONNECTE = {
  statut: 401,
  corps: { statut: 401, code: 'NON_CONNECTE', message: 'Connectez-vous.' },
};

describe('Connexion', () => {
  it('redirige vers la connexion quand il n’y a pas de session', async () => {
    simulerApi({ 'GET /auth/moi': NON_CONNECTE });
    rendreRoute('/projets');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
  });

  it('valide la saisie avant d’appeler l’API', async () => {
    const appels = simulerApi({ 'GET /auth/moi': NON_CONNECTE });
    rendreRoute('/connexion');
    await userEvent.click(await screen.findByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByText('Adresse e-mail invalide.')).toBeInTheDocument();
    expect(appels.filter((a) => a.methode === 'POST')).toHaveLength(0);
  });

  it("affiche le message de l'API sans dire si l'adresse existe", async () => {
    simulerApi({
      'GET /auth/moi': NON_CONNECTE,
      'POST /auth/connexion': {
        statut: 401,
        corps: {
          statut: 401,
          code: 'NON_CONNECTE',
          message: 'Adresse e-mail ou mot de passe incorrect.',
        },
      },
    });
    rendreRoute('/connexion');
    await userEvent.type(
      await screen.findByLabelText('Adresse e-mail'),
      'awa.diallo@pilot-dpi.test',
    );
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'mauvais');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Adresse e-mail ou mot de passe incorrect.',
    );
  });

  it('enchaîne sur le changement de mot de passe à la première connexion', async () => {
    simulerApi({
      'GET /auth/moi': NON_CONNECTE,
      'POST /auth/connexion': {
        corps: { ...utilisateurTest('RESPONSABLE'), doitChangerMotDePasse: true },
      },
    });
    rendreRoute('/connexion');
    await userEvent.type(
      await screen.findByLabelText('Adresse e-mail'),
      'awa.diallo@pilot-dpi.test',
    );
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'Temporaire-2026');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    await waitFor(() =>
      expect(
        screen.getByText(/Première connexion : choisissez votre mot de passe/),
      ).toBeInTheDocument(),
    );
  });
});
