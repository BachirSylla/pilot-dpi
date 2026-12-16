import type { HistoriqueProjet, ProjetDetail } from '@pilot-dpi/contrats';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('RESPONSABLE');

const projet = (surcharge: Partial<ProjetDetail> = {}): ProjetDetail => ({
  id: 'b2f1c8e4-0000-4000-8000-000000000002',
  code: 'P002',
  nom: 'SIGNA BANQUE-A',
  client: null,
  statut: 'EN_COURS',
  meteo: 'VERT',
  priorite: 'MOYENNE',
  avancement: 80,
  dateDebut: '2026-01-05',
  dateFinPrevue: '2027-03-15',
  derniereMiseAJour: '2026-12-01T10:00:00.000Z',
  responsables: [{ id: MOI.id, prenom: 'Mariama', nom: 'Diouf', principal: true, actif: true }],
  ficheAJour: false,
  anomalies: [],
  depuisDerniereReunion: { avancement: 80, meteo: 'VERT', dateFinPrevue: '2027-03-15' },
  nouveau: false,
  description: null,
  dateFinReelle: null,
  chargeEstimeeJH: null,
  faitMarquant: 'Recette en cours',
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  jalons: [],
  risques: [],
  blocagesOuverts: [],
  actionsOuvertes: [],
  meteoDepuis: '2026-12-03T09:00:00.000Z',
  derniereMiseAJourPar: { id: MOI.id, prenom: 'Mariama', nom: 'Diouf' },
  derniereReunion: {
    reunionNumero: 23,
    reunionDate: '2026-12-04T09:00:00.000Z',
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 80,
    dateDebut: '2026-01-05',
    dateFinPrevue: '2027-03-15',
    faitMarquant: 'Recette en cours',
  },
  ...surcharge,
});

const routesDeBase = (p: ProjetDetail) => ({
  'GET /auth/moi': { corps: MOI },
  'GET /projets/P002': { corps: p },
  'GET /utilisateurs': {
    corps: [
      {
        id: MOI.id,
        prenom: 'Mariama',
        nom: 'Diouf',
        email: MOI.email,
        role: 'RESPONSABLE',
        actif: true,
        telephone: null,
        derniereConnexion: null,
      },
    ],
  },
  'GET /clients': { corps: [] },
});

async function ouvrirPanneau() {
  const utilisateur = userEvent.setup();
  const boutons = await screen.findAllByRole('button', { name: /Mettre à jour/ });
  await utilisateur.click(boutons[0]!);
  const panneau = await screen.findByRole('dialog', { name: 'Mettre à jour ma fiche' });
  return { utilisateur, panneau };
}

// Page chargée à la demande (React.lazy) : on la charge une fois avant les tests
beforeAll(async () => {
  await import('../pages/FicheProjet.tsx');
}, 60_000);

describe('Mise à jour de la fiche (F2)', () => {
  it('pré-remplit le formulaire et affiche les valeurs de la dernière réunion', async () => {
    simulerApi(routesDeBase(projet()));
    rendreRoute('/projets/P002');
    const { panneau } = await ouvrirPanneau();
    expect(within(panneau).getByRole('spinbutton', { name: 'Avancement' })).toHaveValue(80);
    expect(within(panneau).getByRole('radio', { name: /Vert/ })).toBeChecked();
    expect(within(panneau).getByText(/Réunion n° 23 : 80\s%/)).toBeInTheDocument();
  });

  it('RG-07 : passer au rouge sans action propose de la créer, et l’envoie avec la fiche', async () => {
    let corpsEnvoye: Record<string, unknown> = {};
    simulerApi({
      ...routesDeBase(projet()),
      'PUT /projets/P002/fiche': (init) => {
        corpsEnvoye = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return { corps: projet({ meteo: 'ROUGE', avancement: 98 }) };
      },
    });
    rendreRoute('/projets/P002');
    const { utilisateur, panneau } = await ouvrirPanneau();

    const avancement = within(panneau).getByRole('spinbutton', { name: 'Avancement' });
    await utilisateur.clear(avancement);
    await utilisateur.type(avancement, '98');
    await utilisateur.click(within(panneau).getByRole('radio', { name: /Rouge/ }));
    await utilisateur.clear(within(panneau).getByRole('textbox', { name: 'Fait marquant' }));

    // Règles vérifiées à la saisie, avec un message qui dit quoi corriger
    expect(within(panneau).getByText(/doit avoir un fait marquant/)).toBeInTheDocument();
    expect(within(panneau).getByRole('heading', { name: 'Action à mener' })).toBeInTheDocument();

    await utilisateur.type(
      within(panneau).getByRole('textbox', { name: 'Fait marquant' }),
      'Serveur de recette indisponible',
    );
    await utilisateur.type(
      within(panneau).getByRole('textbox', { name: 'Quoi ?' }),
      'Relancer l’équipe infrastructure',
    );
    await utilisateur.click(screen.getByRole('button', { name: 'Valider ma fiche' }));

    await waitFor(() => expect(corpsEnvoye.meteo).toBe('ROUGE'));
    expect(corpsEnvoye).toMatchObject({
      avancement: 98,
      faitMarquant: 'Serveur de recette indisponible',
      nouvelleAction: { libelle: 'Relancer l’équipe infrastructure', responsableId: MOI.id },
    });
    expect(await screen.findByText('Fiche mise à jour.')).toBeInTheDocument();
  });

  it('affiche le message clair renvoyé par l’API sous le champ concerné', async () => {
    simulerApi({
      ...routesDeBase(projet()),
      'PUT /projets/P002/fiche': {
        statut: 422,
        corps: {
          statut: 422,
          code: 'REGLE_METIER',
          regle: 'RG-03',
          message: 'La date de fin prévue ne peut pas être antérieure à la date de début.',
          details: [{ champ: 'dateFinPrevue', message: 'Choisissez une date après le début.' }],
        },
      },
    });
    rendreRoute('/projets/P002');
    const { utilisateur, panneau } = await ouvrirPanneau();
    await utilisateur.click(screen.getByRole('button', { name: 'Valider ma fiche' }));
    expect(await within(panneau).findByRole('alert')).toHaveTextContent(/date de fin prévue/);
    expect(within(panneau).getByText('Choisissez une date après le début.')).toBeInTheDocument();
  });

  it('RG-09 : à 100 % en cours, suggère « Terminé » ou « En maintenance » sans bloquer', async () => {
    simulerApi(routesDeBase(projet({ avancement: 100 })));
    rendreRoute('/projets/P002');
    const { utilisateur, panneau } = await ouvrirPanneau();
    expect(within(panneau).getByText(/terminé, ou passé en maintenance/)).toBeInTheDocument();
    await utilisateur.click(within(panneau).getByRole('button', { name: 'En maintenance' }));
    expect(within(panneau).getByRole('combobox', { name: 'Statut' })).toHaveValue('EN_MAINTENANCE');
  });

  it('« Rien de nouveau » valide la fiche sans changement', async () => {
    const appels = simulerApi({
      ...routesDeBase(projet()),
      'POST /projets/P002/fiche/validation': { corps: projet({ ficheAJour: true }) },
    });
    rendreRoute('/projets/P002');
    const { utilisateur } = await ouvrirPanneau();
    await utilisateur.click(screen.getByRole('button', { name: 'Rien de nouveau' }));
    expect(await screen.findByText('Fiche validée : rien de nouveau.')).toBeInTheDocument();
    expect(appels.some((a) => a.methode === 'POST' && a.url.endsWith('/fiche/validation'))).toBe(
      true,
    );
  });

  it('un responsable qui n’est pas sur le projet ne voit pas « Mettre à jour »', async () => {
    simulerApi(
      routesDeBase(
        projet({
          responsables: [
            { id: 'autre', prenom: 'Awa', nom: 'Diallo', principal: true, actif: true },
          ],
        }),
      ),
    );
    rendreRoute('/projets/P002');
    expect(await screen.findByRole('heading', { name: 'SIGNA BANQUE-A' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mettre à jour/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Informations' })).not.toBeInTheDocument();
  });
});

describe('En-tête de la fiche', () => {
  it('dit depuis quand la météo est la même et qui a mis la fiche à jour', async () => {
    simulerApi(routesDeBase(projet()));
    rendreRoute('/projets/P002');
    expect(await screen.findByText(/Vert depuis le 3 déc\. 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Mis à jour .* par Mariama DIOUF/)).toBeInTheDocument();
  });
});

describe('Onglet Historique (F7)', () => {
  it('affiche « Avancement : 80 % → 98 % · Prénom NOM · il y a … »', async () => {
    const historique: HistoriqueProjet = {
      courbe: [
        {
          libelle: 'Réunion n° 23',
          date: '2026-12-04T09:00:00.000Z',
          avancement: 80,
          meteo: 'VERT',
        },
        { libelle: 'Aujourd’hui', date: new Date().toISOString(), avancement: 98, meteo: 'ROUGE' },
      ],
      evenements: [
        {
          id: '1',
          date: new Date(Date.now() - 5 * 60_000).toISOString(),
          auteur: { id: MOI.id, prenom: 'Awa', nom: 'Diallo' },
          entite: 'projets',
          operation: 'MODIFICATION',
          objet: null,
          validation: true,
          changements: [
            {
              champ: 'avancement',
              libelle: 'Avancement',
              type: 'pourcentage',
              avant: '80',
              apres: '98',
            },
            { champ: 'meteo', libelle: 'Météo', type: 'meteo', avant: 'VERT', apres: 'ROUGE' },
          ],
        },
      ],
    };
    simulerApi({
      ...routesDeBase(projet()),
      'GET /projets/P002/historique': { corps: historique },
    });
    rendreRoute('/projets/P002?onglet=historique');
    expect(await screen.findByText(/Avancement : 80\s% → 98\s%/)).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === 'LI' && el.textContent?.replace(/\s+/g, ' ') === 'Météo : Vert → Rouge',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('+18')).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          /^Awa DIALLO · il y a 5 minutes$/.test(element.textContent ?? ''),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Fiche mise à jour et validée')).toBeInTheDocument();
    // Données du graphique accessibles en tableau
    expect(screen.getByRole('table', { name: 'Avancement par réunion' })).toBeInTheDocument();
  });
});
