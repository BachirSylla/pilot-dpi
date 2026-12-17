import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const PARAMETRES = [
  ['RAPPEL_JOURS_AVANT_REUNION', '2'],
  ['SEUIL_STAGNATION_REUNIONS', '2'],
  ['SEUIL_BLOCAGE_FIN_POURCENT', '90'],
  ['SEUIL_BLOCAGE_FIN_JOURS', '30'],
  ['RELANCE_ACTION_JOURS_AVANT', '1'],
].map(([cle, valeur]) => ({ cle, valeur, description: `Explication de ${cle}` }));

describe('Administration · Paramètres', () => {
  it('affiche chaque paramètre avec son explication et enregistre une nouvelle valeur', async () => {
    const appels = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /parametres': { corps: PARAMETRES },
      'PATCH /parametres/SEUIL_STAGNATION_REUNIONS': {
        corps: { ...PARAMETRES[1], valeur: '3' },
      },
    });
    rendreRoute('/administration/parametres');
    const champ = await screen.findByLabelText('Projet stagnant');
    expect(screen.getByText('Explication de SEUIL_STAGNATION_REUNIONS')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Enregistrer' })[0]).toBeDisabled();

    await userEvent.clear(champ);
    await userEvent.type(champ, '3');
    const ligne = champ.closest('div.flex.flex-col.gap-2') as HTMLElement;
    await userEvent.click(
      Array.from(ligne.querySelectorAll('button')).find((b) => b.textContent === 'Enregistrer')!,
    );

    await waitFor(() => expect(appels.some((a) => a.methode === 'PATCH')).toBe(true));
    expect(JSON.parse(String(appels.find((a) => a.methode === 'PATCH')!.init!.body))).toEqual({
      valeur: 3,
    });
  });
});
