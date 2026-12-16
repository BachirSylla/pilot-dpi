import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('COORDINATEUR');
const personne = (n: string, prenom: string) => ({
  id: `00000000-0000-4000-8000-00000000002${n}`,
  prenom,
  nom: 'Test',
  email: `${prenom.toLowerCase()}@pilot-dpi.test`,
  role: 'RESPONSABLE',
  actif: true,
  telephone: null,
  derniereConnexion: null,
});

describe('Planifier une réunion', () => {
  it('« Tout décocher » puis « Tout cocher » les participants', async () => {
    simulerApi({
      'GET /auth/moi': { corps: MOI },
      'GET /reunions': { corps: { enCours: null, planifiees: [], passees: [] } },
      'GET /utilisateurs': { corps: [personne('1', 'Awa'), personne('2', 'Moussa')] },
    });
    rendreRoute('/reunions');
    await userEvent.click(await screen.findByRole('button', { name: /Planifier/ }));
    const cases = await screen.findAllByRole('checkbox');
    expect(cases).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Tout décocher' }));
    expect(screen.getAllByRole('checkbox').every((c) => !(c as HTMLInputElement).checked)).toBe(
      true,
    );
    expect(screen.getByText('Participants · 0 invités')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Planifier' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Tout cocher' }));
    expect(screen.getAllByRole('checkbox').every((c) => (c as HTMLInputElement).checked)).toBe(
      true,
    );
  });
});
