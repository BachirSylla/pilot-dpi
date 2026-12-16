import type { ProjetDetail, UtilisateurResume } from '@pilot-dpi/contrats';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { creerClientRequetes } from '../../../app/App.tsx';
import { simulerApi } from '../../../test/rendu.tsx';
import { GererResponsables } from '../composants/GererResponsables.tsx';

const personne = (id: string, prenom: string, nom: string, role: UtilisateurResume['role']) => ({
  id: `00000000-0000-4000-8000-00000000000${id}`,
  prenom,
  nom,
  email: `${prenom}@pilot-dpi.test`,
  role,
  actif: true,
  telephone: null,
  derniereConnexion: null,
});
const AWA = personne('1', 'Awa', 'Diallo', 'RESPONSABLE');
const MOUSSA = personne('2', 'Moussa', 'Sarr', 'RESPONSABLE');
const KHADY = personne('3', 'Khady', 'Ndiaye', 'MEMBRE');

const projet = {
  code: 'P002',
  nom: 'Signature Énergie',
  responsables: [{ ...AWA, principal: true }],
  actionsOuvertes: [
    {
      id: '00000000-0000-4000-8000-0000000000a1',
      libelle: 'Relancer le client',
      statut: 'A_FAIRE',
      echeance: '2027-01-10',
      responsable: AWA,
    },
    {
      id: '00000000-0000-4000-8000-0000000000a2',
      libelle: 'Préparer la recette',
      statut: 'A_FAIRE',
      echeance: '2027-01-12',
      responsable: AWA,
    },
  ],
} as unknown as ProjetDetail;

function rendre() {
  const appels = simulerApi({
    'GET /utilisateurs': { corps: [AWA, MOUSSA, KHADY] },
    'PUT /projets/P002/responsables': { corps: projet },
  });
  render(
    <QueryClientProvider client={creerClientRequetes()}>
      <GererResponsables projet={projet} ouvert onFermer={() => {}} onEnregistre={() => {}} />
    </QueryClientProvider>,
  );
  return appels;
}

describe('Responsables du projet', () => {
  it('RG-13 : désigner un membre affiche « X deviendra responsable »', async () => {
    rendre();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Khady NDIAYE' }));
    expect(screen.getByText(/Khady NDIAYE deviendra responsable/)).toBeInTheDocument();
  });

  it('RG-14 : remplacer le principal propose ses actions ouvertes, cochées par défaut', async () => {
    const appels = rendre();
    await screen.findByRole('checkbox', { name: 'Khady NDIAYE' });
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Responsable principal' }),
      MOUSSA.id,
    );
    expect(screen.getByText(/Transférer à Moussa SARR/)).toBeInTheDocument();
    // Une action décochée reste à Awa
    await userEvent.click(screen.getByRole('checkbox', { name: /Préparer la recette/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => {
      const appel = appels.find((a) => a.methode === 'PUT');
      expect(JSON.parse(String(appel?.init?.body))).toEqual({
        responsablePrincipalId: MOUSSA.id,
        coResponsableIds: [],
        actionsATransferer: ['00000000-0000-4000-8000-0000000000a1'],
      });
    });
  });
});
