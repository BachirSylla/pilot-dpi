import type { Page, ProjetResume } from '@pilot-dpi/contrats';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const projet = (surcharge: Partial<ProjetResume>): ProjetResume => ({
  id: crypto.randomUUID(),
  code: 'P001',
  nom: 'SIGNA BANQUE-A',
  client: null,
  statut: 'EN_COURS',
  meteo: 'ROUGE',
  priorite: 'MOYENNE',
  avancement: 98,
  dateDebut: null,
  dateFinPrevue: null,
  faitMarquant: null,
  derniereMiseAJour: null,
  responsables: [],
  ficheAJour: false,
  anomalies: ['RESPONSABLE_A_DESIGNER', 'DATES_A_RENSEIGNER', 'CLIENT_A_RENSEIGNER'],
  depuisDerniereReunion: null,
  nouveau: false,
  ...surcharge,
});

const page = (elements: ProjetResume[]): Page<ProjetResume> => ({
  elements,
  total: elements.length,
  page: 1,
  taille: 50,
});

describe('Liste des projets', () => {
  it('RG-12 : le coordinateur voit la colonne budget', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /projets': { corps: page([projet({ budgetPrevu: 25_000_000, budgetConsomme: 0 })]) },
      'GET /utilisateurs': { corps: [] },
      'GET /clients': { corps: [] },
    });
    rendreRoute('/projets');
    expect(await screen.findByRole('columnheader', { name: 'Budget prévu' })).toBeInTheDocument();
    expect(screen.getByText(/25\s000\s000\sFCFA/)).toBeInTheDocument();
  });

  it('RG-12 : un responsable voit la liste sans le budget', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('RESPONSABLE') },
      'GET /projets': { corps: page([projet({})]) },
      'GET /utilisateurs': { corps: [] },
      'GET /clients': { corps: [] },
    });
    rendreRoute('/projets');
    const tableau = await screen.findByRole('table');
    expect(within(tableau).getByText('SIGNA BANQUE-A')).toBeInTheDocument();
    expect(
      within(tableau).queryByRole('columnheader', { name: 'Budget prévu' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Importer/ })).not.toBeInTheDocument();
  });

  it('signale les fiches à compléter et la météo par une icône et un libellé', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('MEMBRE') },
      'GET /projets': { corps: page([projet({})]) },
      'GET /utilisateurs': { corps: [] },
      'GET /clients': { corps: [] },
    });
    rendreRoute('/projets');
    const tableau = await screen.findByRole('table');
    expect(within(tableau).getByText('3 à compléter')).toBeInTheDocument();
    expect(within(tableau).getByText('Rouge')).toBeInTheDocument();
  });

  it('garde les filtres dans l’URL et les envoie à l’API', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('MEMBRE') },
      'GET /projets': { corps: page([projet({})]) },
      'GET /utilisateurs': { corps: [] },
      'GET /clients': { corps: [] },
    });
    rendreRoute('/projets?statut=EN_COURS');
    await screen.findByRole('table');
    expect(screen.getByRole('button', { name: 'En cours' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Rouge' }));
    await vi.waitFor(() =>
      expect(
        appels.some((a) => a.url.includes('meteo=ROUGE') && a.url.includes('statut=EN_COURS')),
      ).toBe(true),
    );
  });

  it('propose l’import quand il n’y a encore aucun projet (coordinateur)', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /projets': { corps: page([]) },
      'GET /utilisateurs': { corps: [] },
      'GET /clients': { corps: [] },
    });
    rendreRoute('/projets');
    expect(await screen.findByText('Aucun projet pour le moment')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Importer le fichier Excel des projets' }),
    ).toBeInTheDocument();
  });
});
