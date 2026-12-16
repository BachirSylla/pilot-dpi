import type { ActionDetail } from '@pilot-dpi/contrats';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { dateDuJourIso } from '../../../lib/formats.ts';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const MOI = utilisateurTest('RESPONSABLE');

const action = (id: string, libelle: string, echeance: string, enRetard = false): ActionDetail => ({
  id,
  libelle,
  description: null,
  statut: 'A_FAIRE',
  echeance,
  responsable: { id: MOI.id, prenom: MOI.prenom, nom: MOI.nom },
  commentaire: null,
  dateRealisation: null,
  projet: { code: 'P002', nom: 'Signature Énergie' },
  reunionOrigine: { numero: 3, date: '2026-12-03T10:00:00.000Z' },
  decisionId: null,
  enRetard,
  createdAt: '2026-12-03T10:30:00.000Z',
});

function routes() {
  return {
    'GET /auth/moi': { corps: MOI },
    'GET /utilisateurs': { corps: [] },
    'GET /actions': { corps: [] as ActionDetail[] },
  };
}

describe('Mes actions', () => {
  it('regroupe en retard, cette semaine, plus tard ; la case marque l’action faite', async () => {
    const ouvertes = [
      action('a1', 'Faire signer le bon de commande', dateDuJourIso(-4), true),
      action('a2', 'Relancer le client', dateDuJourIso(3)),
      action('a3', 'Préparer la recette', dateDuJourIso(30)),
    ];
    const appels = simulerApi({
      ...routes(),
      'GET /actions': { corps: ouvertes },
      'PATCH /actions/a1': { corps: { ...ouvertes[0], statut: 'FAITE' } },
    });
    rendreRoute('/mes-actions');
    const retard = (await screen.findByRole('heading', { name: /En retard/ })).closest(
      'div',
    )!.parentElement!;
    expect(within(retard).getByText('Faire signer le bon de commande')).toBeInTheDocument();
    const semaine = screen
      .getByRole('heading', { name: /Cette semaine/ })
      .closest('div')!.parentElement!;
    expect(within(semaine).getByText('Relancer le client')).toBeInTheDocument();
    const tard = screen.getByRole('heading', { name: /Plus tard/ }).closest('div')!.parentElement!;
    expect(within(tard).getByText('Préparer la recette')).toBeInTheDocument();
    expect(appels.some((a) => a.url.includes('responsable=moi'))).toBe(true);

    await userEvent.click(
      screen.getByRole('checkbox', { name: /Faire signer le bon de commande/ }),
    );
    await waitFor(() => {
      const appel = appels.find((a) => a.methode === 'PATCH');
      expect(JSON.parse(String(appel?.init?.body))).toEqual({ statut: 'FAITE' });
    });
  });

  it('annuler une action demande un commentaire (RG-27)', async () => {
    const a = action('a2', 'Relancer le client', dateDuJourIso(3));
    const appels = simulerApi({
      ...routes(),
      'GET /actions': { corps: [a] },
      'PATCH /actions/a2': { corps: { ...a, statut: 'ANNULEE' } },
    });
    rendreRoute('/mes-actions');
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: /Statut de/ }),
      'ANNULEE',
    );
    const bouton = screen.getByRole('button', { name: 'Annuler l’action' });
    expect(bouton).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: /Pourquoi/ }), 'Le client a renoncé');
    await userEvent.click(bouton);
    await waitFor(() => {
      const appel = appels.find((x) => x.methode === 'PATCH');
      expect(JSON.parse(String(appel?.init?.body))).toEqual({
        statut: 'ANNULEE',
        commentaire: 'Le client a renoncé',
      });
    });
  });

  it('un responsable ne voit pas « Toutes les actions »', async () => {
    simulerApi({ ...routes(), 'GET /actions': { corps: [] } });
    rendreRoute('/mes-actions');
    expect(await screen.findByText('Aucune action ouverte')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Toutes les actions' })).toBeNull();
  });
});
