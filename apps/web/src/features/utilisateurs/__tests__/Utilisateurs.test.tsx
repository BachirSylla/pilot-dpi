import type { ResponsabilitesUtilisateur, UtilisateurResume } from '@pilot-dpi/contrats';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('COORDINATEUR');
const compte = (id: string, prenom: string, nom: string, role: UtilisateurResume['role']) => ({
  id: `00000000-0000-4000-8000-00000000001${id}`,
  prenom,
  nom,
  email: `${prenom.toLowerCase()}@pilot-dpi.test`,
  role,
  actif: true,
  telephone: null,
  derniereConnexion: null,
});
const FATOU = compte('1', 'Fatou', 'Ndoye', 'RESPONSABLE');
const MOUSSA = compte('2', 'Moussa', 'Sarr', 'RESPONSABLE');
const KHADY = compte('3', 'Khady', 'Ndiaye', 'MEMBRE');

const responsabilites: ResponsabilitesUtilisateur = {
  projets: [
    { code: 'P004', nom: 'Projet de Fatou', statut: 'EN_COURS', principal: true },
    { code: 'P007', nom: 'Projet partagé', statut: 'EN_COURS', principal: false },
  ],
  actions: [
    {
      id: '00000000-0000-4000-8000-0000000000b1',
      libelle: 'Livrer la maquette',
      echeance: '2027-01-10',
      projet: { code: 'P007', nom: 'Projet partagé' },
    },
    {
      id: '00000000-0000-4000-8000-0000000000b2',
      libelle: 'Former l’équipe',
      echeance: '2027-01-12',
      projet: null,
    },
  ],
};

describe('Administration · Utilisateurs', () => {
  it('RG-15 : la désactivation montre projets et actions et réaffecte ce qui est choisi', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: MOI },
      'GET /utilisateurs': {
        corps: [
          { ...compte('0', 'Mariama', 'Diouf', 'COORDINATEUR'), id: MOI.id },
          FATOU,
          MOUSSA,
          KHADY,
        ],
      },
      [`GET /utilisateurs/${FATOU.id}/responsabilites`]: { corps: responsabilites },
      [`POST /utilisateurs/${FATOU.id}/desactivation`]: { statut: 204, corps: null },
    });
    rendreRoute('/administration/utilisateurs');
    const ligne = await screen.findByRole('row', { name: /Fatou NDOYE/ });
    await userEvent.click(within(ligne).getByRole('button', { name: 'Désactiver' }));

    expect(await screen.findByText('Projet de Fatou')).toBeInTheDocument();
    expect(screen.getByText(/P004 apparaîtra en « responsable à désigner »/)).toBeInTheDocument();

    // Khady (membre) remplace Fatou sur P007 : avertissement, et l'action de P007 la suit
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Remplaçant sur P007' }),
      KHADY.id,
    );
    expect(screen.getByText(/Khady NDIAYE deviendra responsable/)).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Nouveau responsable de « Livrer la maquette »' }),
    ).toHaveValue(KHADY.id);
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Nouveau responsable de « Former l’équipe »' }),
      MOUSSA.id,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Désactiver le compte' }));

    await waitFor(() => {
      const appel = appels.find((a) => a.methode === 'POST');
      expect(JSON.parse(String(appel?.init?.body))).toEqual({
        projets: [{ code: 'P007', remplacantId: KHADY.id }],
        actions: [
          { id: '00000000-0000-4000-8000-0000000000b1', responsableId: KHADY.id },
          { id: '00000000-0000-4000-8000-0000000000b2', responsableId: MOUSSA.id },
        ],
      });
    });
  });

  it('le coordinateur ne peut ni se désactiver ni changer son propre rôle', async () => {
    simulerApi({
      'GET /auth/moi': { corps: MOI },
      'GET /utilisateurs': {
        corps: [{ ...compte('0', 'Mariama', 'Diouf', 'COORDINATEUR'), id: MOI.id }],
      },
    });
    rendreRoute('/administration/utilisateurs');
    const ligne = await screen.findByRole('row', { name: /Mariama DIOUF/ });
    expect(within(ligne).queryByRole('button', { name: 'Désactiver' })).toBeNull();
    expect(within(ligne).getByRole('combobox')).toBeDisabled();
  });
});
