import type { FileNotifications, NotificationResume } from '@pilot-dpi/contrats';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const notification = (id: string, surcharge: Partial<NotificationResume>): NotificationResume => ({
  id: `00000000-0000-4000-8000-00000000000${id}`,
  type: 'COMPTE_RENDU',
  canal: 'EMAIL',
  statut: 'ENVOYEE',
  sujet: 'Compte rendu de la réunion n° 24 du 17 déc. 2026',
  destinataire: {
    id: '00000000-0000-4000-8000-0000000000a1',
    prenom: 'Awa',
    nom: 'Diallo',
    email: 'awa.diallo@pilot-dpi.test',
  },
  tentatives: 1,
  erreur: null,
  planifieeAt: '2026-12-17T12:00:00.000Z',
  envoyeeAt: '2026-12-17T12:01:00.000Z',
  createdAt: '2026-12-17T12:00:00.000Z',
  ...surcharge,
});

const echec = notification('2', {
  type: 'RAPPEL_MISE_A_JOUR',
  statut: 'ECHEC',
  sujet: '2 fiches à mettre à jour avant la réunion du 18 déc. 2026',
  tentatives: 3,
  erreur: 'Serveur SMTP injoignable',
  envoyeeAt: null,
});

const file: FileNotifications = {
  compteurs: { EN_ATTENTE: 0, ENVOYEE: 1, ECHEC: 1 },
  notifications: [notification('1', {}), echec],
};

describe('Administration · Notifications', () => {
  it('les échecs viennent en tête, avec leur erreur ; « Réessayer » les remet en file', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /notifications': { corps: file },
      [`POST /notifications/${echec.id}/reessai`]: {
        corps: { ...echec, statut: 'EN_ATTENTE', tentatives: 0 },
      },
    });
    rendreRoute('/administration/notifications');

    expect(
      await screen.findByText(/1 notification en échec après trois tentatives/),
    ).toBeInTheDocument();
    const lignes = screen.getAllByRole('row').slice(1);
    expect(within(lignes[0]!).getByText('Serveur SMTP injoignable')).toBeInTheDocument();
    expect(within(lignes[0]!).getByText('3 / 3 tentatives')).toBeInTheDocument();

    await userEvent.click(within(lignes[0]!).getByRole('button', { name: 'Réessayer' }));
    await waitFor(() =>
      expect(appels.some((a) => a.url === `/api/v1/notifications/${echec.id}/reessai`)).toBe(true),
    );
  });

  it('filtre par statut', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /notifications': { corps: file },
    });
    rendreRoute('/administration/notifications');
    await userEvent.click(await screen.findByRole('button', { name: /Échecs/ }));
    await waitFor(() =>
      expect(appels.some((a) => a.url === '/api/v1/notifications?statut=ECHEC')).toBe(true),
    );
  });
});
