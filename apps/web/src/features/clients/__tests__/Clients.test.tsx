import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const ALPHA = {
  id: '00000000-0000-4000-8000-0000000000c1',
  nom: 'Banque Alpha',
  sigle: 'BA',
  secteur: 'Banque',
  actif: true,
};

describe('Administration · Clients', () => {
  it('liste, crée, corrige et désactive un client', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /clients': { corps: [ALPHA] },
      'POST /clients': { statut: 201, corps: { ...ALPHA, id: crypto.randomUUID() } },
      [`PATCH /clients/${ALPHA.id}`]: { corps: ALPHA },
    });
    rendreRoute('/administration/clients');
    const ligne = await screen.findByRole('row', { name: /Banque Alpha/ });

    // Création : les champs facultatifs vides ne sont pas envoyés
    await userEvent.click(screen.getByRole('button', { name: /Nouveau client/ }));
    await userEvent.type(screen.getByLabelText('Nom'), 'Ministère Bêta');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.methode === 'POST')).toBe(true));
    expect(JSON.parse(String(appels.find((a) => a.methode === 'POST')!.init!.body))).toEqual({
      nom: 'Ministère Bêta',
    });

    // Correction
    await userEvent.click(within(ligne).getByRole('button', { name: 'Modifier' }));
    const nom = screen.getByLabelText('Nom');
    expect(nom).toHaveValue('Banque Alpha');
    await userEvent.clear(nom);
    await userEvent.type(nom, 'Banque Alpha SA');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.filter((a) => a.methode === 'PATCH')).toHaveLength(1));
    expect(JSON.parse(String(appels.find((a) => a.methode === 'PATCH')!.init!.body))).toMatchObject(
      { nom: 'Banque Alpha SA' },
    );

    // Désactivation : jamais de suppression
    await userEvent.click(within(ligne).getByRole('button', { name: 'Désactiver' }));
    await waitFor(() => expect(appels.filter((a) => a.methode === 'PATCH')).toHaveLength(2));
    expect(JSON.parse(String(appels.filter((a) => a.methode === 'PATCH')[1]!.init!.body))).toEqual({
      actif: false,
    });
  });
});
