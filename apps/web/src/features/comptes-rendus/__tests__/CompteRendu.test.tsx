import type { CompteRenduDetail, ContenuCompteRendu } from '@pilot-dpi/contrats';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const contenu: ContenuCompteRendu = {
  reunion: {
    numero: 24,
    titre: 'Réunion de coordination DPI',
    date: '2026-12-17T10:00:00.000Z',
    lieu: 'Salle Dakar',
    animateur: 'Mariama DIOUF',
    secretaire: null,
  },
  presences: { presents: ['Awa DIALLO'], absents: [], excuses: [] },
  introduction: null,
  synthese: {
    parMeteo: { VERT: 1, ORANGE: 0, ROUGE: 0, SANS: 0 },
    parStatut: { NON_DEMARRE: 0, EN_COURS: 1, EN_MAINTENANCE: 0, SUSPENDU: 0, TERMINE: 0 },
    nouveaux: [],
    passesAuRouge: [],
  },
  actionsPrecedentes: { reunionNumero: null, faites: [], enRetard: [], reportees: [] },
  projets: [
    {
      code: 'P001',
      nom: 'SIGNA Banque',
      client: 'BHS',
      responsables: 'Awa DIALLO',
      statut: 'EN_COURS',
      meteo: 'VERT',
      meteoAvant: null,
      avancement: 98,
      avancementAvant: 80,
      dateFinPrevue: '2027-03-15',
      glissementJours: 0,
      nouveau: false,
      traite: true,
      faitMarquant: null,
      pointsAbordes: 'Recette validée.',
      blocagesEvoques: null,
      decisions: ['Mise en production autorisée'],
      actions: [],
    },
  ],
  blocagesTransverses: [],
  pointsDivers: [],
  decisionsGenerales: [],
  nouvellesActions: [],
  prochaineReunion: null,
};

const brouillon: CompteRenduDetail = {
  id: '00000000-0000-4000-8000-0000000000c1',
  reunion: { numero: 24, date: contenu.reunion.date },
  statut: 'BROUILLON',
  version: 1,
  contenu,
  genereAt: '2026-12-17T11:30:00.000Z',
  diffuseAt: null,
  diffusePar: null,
  modifieDepuisDiffusion: false,
  nbDestinataires: 4,
};

const apercu = { corps: '<!DOCTYPE html><html><body>Aperçu</body></html>' };

describe('Compte rendu (F4)', () => {
  it('le coordinateur envoie le brouillon aux participants', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /reunions/24/compte-rendu': { corps: brouillon },
      'GET /reunions/24/compte-rendu/apercu': apercu,
      'POST /reunions/24/compte-rendu/diffusion': {
        corps: { ...brouillon, statut: 'DIFFUSE', diffuseAt: '2026-12-17T12:00:00.000Z' },
      },
    });
    rendreRoute('/reunions/24/compte-rendu');

    expect(await screen.findByRole('heading', { name: 'Réunion n° 24' })).toBeInTheDocument();
    expect(screen.getByText('Brouillon')).toBeInTheDocument();
    expect(await screen.findByTitle('Aperçu du compte rendu')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Envoyer aux participants' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Envoyer à 4' }));
    expect(await screen.findByText(/4 e-mails en file d’envoi/)).toBeInTheDocument();
    expect(appels.some((a) => a.methode === 'POST')).toBe(true);
  });

  it('les corrections partent sans les lignes de décision laissées vides', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /reunions/24/compte-rendu': { corps: brouillon },
      'GET /reunions/24/compte-rendu/apercu': apercu,
      'PUT /reunions/24/compte-rendu': (init) => ({
        corps: {
          ...brouillon,
          contenu: (JSON.parse(String(init?.body)) as { contenu: ContenuCompteRendu }).contenu,
        },
      }),
    });
    rendreRoute('/reunions/24/compte-rendu');

    await userEvent.click(await screen.findByRole('button', { name: 'Corriger' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Introduction' }), 'Merci à tous.');
    await userEvent.click(screen.getAllByRole('button', { name: 'Ajouter' })[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer les corrections' }));

    await waitFor(() => expect(appels.some((a) => a.methode === 'PUT')).toBe(true));
    const corps = JSON.parse(String(appels.find((a) => a.methode === 'PUT')!.init?.body)) as {
      contenu: ContenuCompteRendu;
    };
    expect(corps.contenu.introduction).toBe('Merci à tous.');
    expect(corps.contenu.projets[0]!.decisions).toEqual(['Mise en production autorisée']);
    // Retour à la relecture après l'enregistrement
    expect(await screen.findByTitle('Aperçu du compte rendu')).toBeInTheDocument();
  });

  it('un membre ne voit pas un compte rendu non diffusé, ni les boutons du coordinateur', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('MEMBRE') },
      'GET /reunions/24/compte-rendu': {
        statut: 404,
        corps: {
          statut: 404,
          code: 'INTROUVABLE',
          message: 'Le compte rendu de la réunion n° 24 n’est pas encore diffusé.',
        },
      },
    });
    rendreRoute('/reunions/24/compte-rendu');
    expect(await screen.findByText('Compte rendu pas encore disponible')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Envoyer/ })).not.toBeInTheDocument();
  });
});
