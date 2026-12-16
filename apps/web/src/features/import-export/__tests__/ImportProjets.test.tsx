import type { ApercuImport, ResultatImport } from '@pilot-dpi/contrats';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const APERCU: ApercuImport = {
  feuille: 'Récapitulatif',
  ligneEntete: 15,
  anomaliesGenerales: [
    {
      code: 'NUMEROS_EN_DOUBLE',
      niveau: 'CORRIGEE',
      message: 'Numéros en double dans la colonne N° (22, 23, 24) : la colonne est ignorée.',
    },
  ],
  responsablesInconnus: [
    {
      cle: 'gaye ndeye',
      texte: 'Ndeye GAYE',
      prenomPropose: 'Ndeye',
      nomPropose: 'GAYE',
      lignes: [27],
    },
  ],
  resume: {
    lignesLues: 1,
    projetsACreer: 1,
    lignesIgnorees: 0,
    responsablesReconnus: 0,
    responsablesInconnus: 1,
    fichesACompleter: 1,
  },
  lignes: [
    {
      ligne: 27,
      codePropose: 'P001',
      nomOriginal: 'E-Facturation',
      nom: 'E-Facturation',
      responsables: [
        { texte: 'Ndeye GAYE', cle: 'gaye ndeye', principal: true, utilisateur: null },
      ],
      dateDebut: null,
      dateFinPrevue: null,
      avancement: 98,
      meteo: null,
      statut: 'EN_COURS',
      faitMarquant: null,
      budgetPrevu: null,
      budgetConsomme: null,
      dejaPresent: false,
      anomalies: [
        { code: 'METEO_A_RENSEIGNER', niveau: 'A_COMPLETER', message: 'Météo à renseigner.' },
      ],
    },
  ],
};

const RESULTAT: ResultatImport = {
  projetsCrees: 1,
  premierCode: 'P001',
  dernierCode: 'P001',
  lignesIgnorees: 0,
  fichesACompleter: 1,
  utilisateursCrees: [
    {
      email: 'ndeye.gaye@pilot-dpi.test',
      prenom: 'Ndeye',
      nom: 'Gaye',
      motDePasseTemporaire: 'abc123XYZ',
    },
  ],
};

describe('Import du fichier Excel', () => {
  it('affiche l’aperçu et ses anomalies, puis confirme avec les choix du coordinateur', async () => {
    let decisionsEnvoyees: unknown;
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /utilisateurs': { corps: [] },
      'POST /import/projets/apercu': { corps: APERCU },
      'POST /import/projets/confirmer': (init) => {
        decisionsEnvoyees = JSON.parse(String((init?.body as FormData).get('decisions')));
        return { statut: 201, corps: RESULTAT };
      },
    });
    rendreRoute('/administration');

    const fichier = new File(['x'], 'exemple-import-fictif.xlsx');
    await userEvent.upload(await screen.findByLabelText('Fichier Excel (.xlsx)'), fichier);
    await userEvent.click(screen.getByRole('button', { name: 'Analyser le fichier' }));

    expect(await screen.findByText(/Numéros en double/)).toBeInTheDocument();
    expect(screen.getByText('Météo à renseigner.')).toBeInTheDocument();
    expect(screen.getByText(/« Ndeye GAYE »/)).toBeInTheDocument();

    // Créer le compte exige une adresse e-mail avant de pouvoir importer
    await userEvent.selectOptions(screen.getByLabelText('Que faire ?'), 'CREER');
    const bouton = screen.getByRole('button', { name: 'Importer 1 projet' });
    expect(bouton).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'ndeye.gaye@pilot-dpi.test');
    expect(bouton).toBeEnabled();
    await userEvent.click(bouton);

    expect(await screen.findByText('1 projet importé')).toBeInTheDocument();
    expect(screen.getByText('abc123XYZ')).toBeInTheDocument();
    expect(decisionsEnvoyees).toEqual({
      responsables: {
        'gaye ndeye': {
          type: 'CREER',
          prenom: 'Ndeye',
          nom: 'GAYE',
          email: 'ndeye.gaye@pilot-dpi.test',
          role: 'RESPONSABLE',
        },
      },
    });
  });

  it('est réservé au coordinateur', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('RESPONSABLE') },
      'GET /projets': { corps: { elements: [], total: 0, page: 1, taille: 1 } },
    });
    rendreRoute('/administration');
    expect(await screen.findByRole('heading', { name: /Bonjour/ })).toBeInTheDocument();
    expect(screen.queryByText('Importer les projets')).not.toBeInTheDocument();
  });
});
