import type { AlerteResume, ListeAlertes } from '@pilot-dpi/contrats';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rendreRoute, simulerApi, utilisateurTest } from '../../../test/rendu.tsx';

const alerte: AlerteResume = {
  id: '00000000-0000-4000-8000-000000000001',
  type: 'DATE_DEPASSEE',
  niveau: 'CRITIQUE',
  statut: 'ACTIVE',
  message: 'Fin prévue le 15 nov. 2026, dépassée',
  detecteeAt: '2026-12-15T09:00:00.000Z',
  critiqueAt: '2026-12-15T09:00:00.000Z',
  resolueAt: null,
  projet: { code: 'P001', nom: 'SIGNA BANQUE-A', meteo: 'ROUGE' },
  action: null,
  motif: null,
  ignoreeAt: null,
  ignoreePar: null,
};
const liste = (alertes: AlerteResume[]): ListeAlertes => ({
  compteurs: { actives: alertes.length, critiques: 1, ignorees: 0 },
  alertes,
});

describe('Alertes', () => {
  it('le coordinateur ignore une alerte en donnant un motif', async () => {
    const api = simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('COORDINATEUR') },
      'GET /alertes': { corps: liste([alerte]) },
      [`POST /alertes/${alerte.id}/ignorer`]: {
        corps: { ...alerte, statut: 'IGNOREE', motif: 'Report validé' },
      },
    });
    rendreRoute('/alertes');
    expect(await screen.findByText('SIGNA BANQUE-A', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Critique')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ignorer' }));
    await userEvent.type(screen.getByLabelText('Motif'), 'Report validé');
    await userEvent.click(screen.getAllByRole('button', { name: 'Ignorer' }).at(-1)!);
    const appel = api.find((a) => a.methode === 'POST');
    expect(appel?.url).toBe(`/api/v1/alertes/${alerte.id}/ignorer`);
    expect(JSON.parse(String(appel?.init?.body))).toEqual({ motif: 'Report validé' });
  });

  it('un responsable lit les alertes sans pouvoir les ignorer', async () => {
    simulerApi({
      'GET /auth/moi': { corps: utilisateurTest('RESPONSABLE') },
      'GET /alertes': { corps: liste([alerte]) },
    });
    rendreRoute('/alertes');
    expect(await screen.findByText('SIGNA BANQUE-A')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ignorer' })).not.toBeInTheDocument();
  });
});
