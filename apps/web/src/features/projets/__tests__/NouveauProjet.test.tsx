import type { Page, ProjetResume } from '@pilot-dpi/contrats';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const AWA = {
  id: '00000000-0000-4000-8000-0000000000a1',
  prenom: 'Awa',
  nom: 'Diallo',
  email: 'awa.diallo@pilot-dpi.test',
  role: 'RESPONSABLE' as const,
  actif: true,
  telephone: null,
  derniereConnexion: null,
};
const MOUSSA = {
  ...AWA,
  id: '00000000-0000-4000-8000-0000000000a2',
  prenom: 'Moussa',
  nom: 'Sarr',
};
const CLIENT = {
  id: '00000000-0000-4000-8000-0000000000c1',
  nom: 'Banque Alpha',
  sigle: null,
  secteur: null,
  actif: true,
};
const vide: Page<ProjetResume> = { elements: [], total: 0, page: 1, taille: 50 };

function preparer(role: 'COORDINATEUR' | 'RESPONSABLE') {
  return simulerApi({
    'GET /auth/moi': { corps: utilisateurTest(role) },
    'GET /projets': { corps: vide },
    'GET /utilisateurs': { corps: [AWA, MOUSSA] },
    'GET /clients': { corps: [CLIENT] },
    'POST /projets': { statut: 201, corps: { code: 'P028', nom: 'Portail RH' } },
  });
}

describe('Nouveau projet (F1)', () => {
  it('le coordinateur crée un projet avec ses champs obligatoires et un co-responsable', async () => {
    const appels = preparer('COORDINATEUR');
    rendreRoute('/projets');
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau projet/ }));

    // RG-05 : sans les champs obligatoires, rien n'est envoyé
    await userEvent.click(screen.getByRole('button', { name: 'Créer le projet' }));
    expect(await screen.findByText('Le nom est obligatoire.')).toBeInTheDocument();
    expect(appels.some((a) => a.methode === 'POST')).toBe(false);

    await userEvent.type(screen.getByLabelText('Nom'), 'Portail RH');
    await userEvent.selectOptions(screen.getByLabelText('Responsable principal'), AWA.id);
    await userEvent.type(screen.getByLabelText('Début'), '2027-01-05');
    await userEvent.type(screen.getByLabelText('Fin prévue'), '2027-06-30');
    await userEvent.selectOptions(screen.getByLabelText('Client'), CLIENT.id);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Moussa SARR' }));
    await userEvent.click(screen.getByRole('button', { name: 'Créer le projet' }));

    await waitFor(() => expect(appels.some((a) => a.methode === 'POST')).toBe(true));
    const corps = JSON.parse(String(appels.find((a) => a.methode === 'POST')!.init!.body));
    expect(corps).toMatchObject({
      nom: 'Portail RH',
      responsablePrincipalId: AWA.id,
      dateDebut: '2027-01-05',
      dateFinPrevue: '2027-06-30',
      clientId: CLIENT.id,
      priorite: 'MOYENNE',
      coResponsableIds: [MOUSSA.id],
    });
    expect(corps).not.toHaveProperty('budgetPrevu');
  });

  it('un responsable ne voit pas le bouton', async () => {
    preparer('RESPONSABLE');
    rendreRoute('/projets');
    expect(await screen.findByRole('heading', { name: 'Projets' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nouveau projet/ })).not.toBeInTheDocument();
  });
});
