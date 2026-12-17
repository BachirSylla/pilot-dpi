import type { TableauDeBord } from '@pilot-dpi/contrats';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const tableau = (surcharge: Partial<TableauDeBord> = {}): TableauDeBord => ({
  projets: {
    total: 27,
    actifs: 21,
    nouveaux: 1,
    meteo: { VERT: 14, ORANGE: 4, ROUGE: 3, SANS: 0 },
    avancementMoyen: 74,
  },
  derniereReunion: { numero: 23, date: '2026-12-04T10:00:00.000Z' },
  prochaineReunion: {
    numero: 24,
    date: '2099-12-18T10:00:00.000Z',
    lieu: 'Salle DPI',
    fichesAJour: 15,
    fichesAttendues: 18,
    retardataires: [
      { id: 'u1', prenom: 'Awa', nom: 'DIALLO', fiches: 2 },
      { id: 'u2', prenom: 'Moussa', nom: 'SARR', fiches: 1 },
    ],
  },
  alertes: { actives: 7, critiques: 2 },
  actions: { ouvertes: 23, enRetard: 5 },
  aRegarder: [
    {
      genre: 'PROJET',
      niveau: 'CRITIQUE',
      code: 'P001',
      meteo: 'ROUGE',
      titre: 'SIGNA BANQUE-A',
      raisons: ['Passé au rouge', 'Fin prévue dépassée de 31 j', 'Aucune action ouverte'],
      lien: '/projets/P001',
    },
    {
      genre: 'ACTION',
      niveau: 'ATTENTION',
      code: 'P007',
      meteo: null,
      titre: 'Relancer le client',
      raisons: ['Action · Awa DIALLO · en retard de 3 j'],
      lien: '/mes-actions?vue=toutes',
    },
  ],
  charge: [
    { id: 'u1', prenom: 'Awa', nom: 'DIALLO', projets: 4, actionsOuvertes: 3, actionsEnRetard: 1 },
  ],
  tendance: [
    {
      numero: 22,
      date: '2026-11-20T10:00:00.000Z',
      avancementMoyen: 70,
      meteo: { VERT: 15, ORANGE: 4, ROUGE: 2, SANS: 0 },
    },
    {
      numero: null,
      date: '2026-12-16T12:00:00.000Z',
      avancementMoyen: 74,
      meteo: { VERT: 14, ORANGE: 4, ROUGE: 3, SANS: 0 },
    },
  ],
  budget: { prevu: 250_000_000, consomme: 100_000_000 },
  moi: { projets: [], actionsOuvertes: 0, actionsEnRetard: 0 },
  ...surcharge,
});

describe('Tableau de bord', () => {
  it('chiffres clés cliquables vers les listes filtrées, « À regarder en premier »', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /tableau-de-bord': { corps: tableau() },
    });
    rendreRoute('/');
    const actifs = await screen.findByRole('link', { name: /Projets actifs/ }, { timeout: 5000 });
    expect(actifs).toHaveAttribute('href', '/projets?statut=NON_DEMARRE,EN_COURS,EN_MAINTENANCE');
    expect(within(actifs).getByText('21')).toBeInTheDocument();
    expect(within(actifs).getByText(/nouveau depuis la n° 23/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /3 projets météo rouge/ })).toHaveAttribute(
      'href',
      '/projets?meteo=ROUGE&statut=NON_DEMARRE,EN_COURS,EN_MAINTENANCE',
    );
    expect(screen.getByRole('link', { name: /Alertes actives/ })).toHaveAttribute(
      'href',
      '/alertes',
    );
    expect(screen.getByRole('link', { name: /Actions en retard/ })).toHaveAttribute(
      'href',
      '/mes-actions?vue=toutes',
    );
    const premier = screen.getByRole('link', { name: /SIGNA BANQUE-A/ });
    expect(premier).toHaveAttribute('href', '/projets/P001');
    expect(premier).toHaveTextContent(
      'Passé au rouge · fin prévue dépassée de 31 j · aucune action ouverte',
    );
    expect(within(premier).getByText('Critique')).toBeInTheDocument();
    // RG-12 : le coordinateur voit le budget
    expect(screen.getByText('Budget des projets actifs')).toBeInTheDocument();
  });

  it('le coordinateur relance les retardataires depuis le bandeau', async () => {
    const api = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /tableau-de-bord': { corps: tableau() },
      'POST /reunions/24/relance-fiches': { corps: { personnes: 2 } },
    });
    rendreRoute('/');
    const bandeau = await screen.findByRole('region', { name: 'Prochaine réunion' });
    expect(within(bandeau).getByText('15')).toBeInTheDocument();
    await userEvent.click(
      within(bandeau).getByRole('button', { name: 'Relancer les 2 retardataires' }),
    );
    expect(await within(bandeau).findByRole('status')).toHaveTextContent(
      'Rappel envoyé à 2 personnes.',
    );
    expect(api.some((a) => a.methode === 'POST' && a.url.endsWith('/relance-fiches'))).toBe(true);
  });

  it('un responsable voit ses projets en tête, sans budget ni bouton de relance', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('RESPONSABLE') },
      'GET /tableau-de-bord': {
        corps: tableau({
          budget: undefined,
          moi: {
            projets: [
              {
                code: 'P002',
                nom: 'Portail Emploi',
                meteo: 'VERT',
                avancement: 60,
                ficheAJour: false,
              },
            ],
            actionsOuvertes: 2,
            actionsEnRetard: 1,
          },
        }),
      },
    });
    rendreRoute('/');
    expect(await screen.findByRole('heading', { name: 'Mes projets' })).toBeInTheDocument();
    expect(screen.getByText('1 fiche à mettre à jour')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Mes actions', level: 2 }).closest('a'),
    ).toHaveTextContent('1 en retard');
    expect(screen.queryByText('Budget des projets actifs')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Relancer/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Actions en retard/ })).toHaveAttribute(
      'href',
      '/mes-actions',
    );
  });
});
