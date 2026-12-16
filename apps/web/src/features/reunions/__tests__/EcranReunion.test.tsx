import type { ListeReunions, ProjetEnSeance, SeanceReunion } from '@pilot-dpi/contrats';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('COORDINATEUR');
const SARR = { id: '00000000-0000-4000-8000-000000000002', prenom: 'Moussa', nom: 'Sarr' };

const projet = (
  code: string,
  nom: string,
  surcharge: Partial<ProjetEnSeance> = {},
): ProjetEnSeance => ({
  code,
  nom,
  client: 'ENB',
  responsables: [{ ...SARR, principal: true }],
  etat: { statut: 'EN_COURS', meteo: 'VERT', avancement: 50, dateFinPrevue: '2027-07-01' },
  avant: {
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 50,
    dateFinPrevue: '2027-07-01',
  },
  nouveau: false,
  ecartAvancement: 0,
  glissementJours: 0,
  recul: false,
  meteoDegradee: false,
  faitMarquant: null,
  ordre: 1,
  pointsAbordes: null,
  blocagesEvoques: null,
  traite: false,
  risquesOuverts: [],
  blocagesOuverts: [],
  actionsOuvertes: [],
  ...surcharge,
});

const seance = (statut: 'EN_COURS' | 'CLOTUREE' = 'EN_COURS'): SeanceReunion => ({
  reunion: {
    id: '91093f30-f820-4583-8f6b-01e8e8628117',
    numero: 4,
    titre: 'Réunion de coordination DPI',
    date: '2026-12-17T10:00:00.000Z',
    lieu: 'Salle DPI',
    statut,
    animateur: { id: MOI.id, prenom: 'Mariama', nom: 'Diouf' },
    ouverteAt: '2026-12-17T10:02:00.000Z',
    clotureeAt: statut === 'CLOTUREE' ? '2026-12-17T11:30:00.000Z' : null,
    nbProjets: 2,
    nbTraites: 0,
    nbDecisions: 0,
    nbActions: 0,
    ordreDuJour: null,
    secretaire: null,
    reunionPrecedente: { numero: 3, date: '2026-12-03T10:00:00.000Z' },
    participants: [],
  },
  projets: [
    projet('P002', 'Signature Énergie', {
      etat: { statut: 'EN_COURS', meteo: 'ROUGE', avancement: 48, dateFinPrevue: '2027-07-01' },
      avant: {
        statut: 'EN_COURS',
        meteo: 'VERT',
        avancement: 42,
        dateFinPrevue: '2027-07-01',
      },
      ecartAvancement: 6,
      meteoDegradee: true,
      faitMarquant: 'Serveur de production non livré',
    }),
    projet('P007', 'Portail Emploi', {
      ordre: 2,
      etat: { statut: 'EN_COURS', meteo: 'ORANGE', avancement: 26, dateFinPrevue: '2027-02-17' },
      avant: {
        statut: 'EN_COURS',
        meteo: 'VERT',
        avancement: 28,
        dateFinPrevue: '2027-02-17',
      },
      ecartAvancement: -2,
      recul: true,
    }),
  ],
  actionsPrecedentes: {
    reunion: { numero: 3, date: '2026-12-03T10:00:00.000Z' },
    bilan: { faites: 1, enCours: 0, aFaire: 0, enRetard: 0, annulees: 0 },
    ouvertes: [],
  },
  blocagesTransverses: [],
  pointsDivers: [],
  decisions: [],
  actions: [],
});

const reunions: ListeReunions = { enCours: null, planifiees: [], passees: [] };

function routes(s: SeanceReunion) {
  return {
    'GET /auth/moi': { corps: MOI },
    'GET /reunions/4/seance': { corps: s },
    'GET /reunions': { corps: reunions },
    'GET /utilisateurs': { corps: [] },
    'PATCH /reunions/4/projets/P002': { statut: 204, corps: null },
    'POST /reunions/4/decisions': {
      statut: 201,
      corps: {
        id: 'd1',
        libelle: 'Mise en production partielle',
        projet: { code: 'P002', nom: 'x' },
        actions: [],
      },
    },
  };
}

beforeEach(() => localStorage.clear());

describe('Écran de réunion', () => {
  it('affiche le projet en thème sombre avec son changement de météo et son delta', async () => {
    simulerApi(routes(seance()));
    const { container } = rendreRoute('/reunions/4/seance?projet=P002');
    expect(await screen.findByRole('heading', { name: 'Signature Énergie' })).toBeInTheDocument();
    expect(container.querySelector('[data-theme="dark"]')).not.toBeNull();
    expect(screen.getByText('Réunion n° 4')).toBeInTheDocument();
    expect(screen.getByText('+6')).toBeInTheDocument();
    expect(screen.getByText('Serveur de production non livré')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clôturer la réunion' })).toBeInTheDocument();
  });

  it('T marque le projet traité, enregistre et passe au suivant', async () => {
    const appels = simulerApi(routes(seance()));
    rendreRoute('/reunions/4/seance?projet=P002');
    await screen.findByRole('heading', { name: 'Signature Énergie' });
    await userEvent.keyboard('t');
    expect(await screen.findByRole('heading', { name: 'Portail Emploi' })).toBeInTheDocument();
    expect(screen.getByText(/Recul depuis la réunion précédente/)).toBeInTheDocument();
    await waitFor(() => {
      const appel = appels.find((a) => a.methode === 'PATCH' && a.url.endsWith('/projets/P002'));
      expect(JSON.parse(String(appel?.init?.body))).toEqual({ traite: true });
    });
    expect(screen.getByRole('progressbar', { name: 'Projets traités' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
  });

  it('D ouvre la saisie d’une décision, Entrée l’enregistre', async () => {
    const appels = simulerApi(routes(seance()));
    rendreRoute('/reunions/4/seance?projet=P002');
    await screen.findByRole('heading', { name: 'Signature Énergie' });
    await userEvent.keyboard('d');
    await userEvent.keyboard('Mise en production partielle{Enter}');
    await waitFor(() => {
      const appel = appels.find((a) => a.methode === 'POST' && a.url.endsWith('/decisions'));
      expect(JSON.parse(String(appel?.init?.body))).toEqual({
        libelle: 'Mise en production partielle',
        projet: 'P002',
      });
    });
  });

  it('une réunion clôturée est en lecture seule', async () => {
    simulerApi(routes(seance('CLOTUREE')));
    rendreRoute('/reunions/4/seance?projet=P002');
    await screen.findByRole('heading', { name: 'Signature Énergie' });
    expect(screen.getByText(/lecture seule/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clôturer la réunion' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
