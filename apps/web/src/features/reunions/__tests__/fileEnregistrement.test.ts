import { ErreurApi } from '../../../lib/api.ts';
import { DELAI_ANTI_REBOND, FileEnregistrement } from '../fileEnregistrement.ts';

function stockageMemoire(): Storage {
  const donnees = new Map<string, string>();
  return {
    get length() {
      return donnees.size;
    },
    clear: () => donnees.clear(),
    getItem: (c) => donnees.get(c) ?? null,
    key: (i) => [...donnees.keys()][i] ?? null,
    removeItem: (c) => void donnees.delete(c),
    setItem: (c, v) => void donnees.set(c, v),
  };
}

describe('Enregistrement automatique de la séance (F3)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('regroupe les frappes et envoie après l’anti-rebond', async () => {
    const envoyer = vi.fn(() => Promise.resolve());
    const file = new FileEnregistrement('cle', envoyer, stockageMemoire());
    file.enregistrer('/reunions/2/projets/P001', { pointsAbordes: 'R' });
    file.enregistrer('/reunions/2/projets/P001', { pointsAbordes: 'Recette' });
    file.enregistrer('/reunions/2/projets/P001', { traite: true });
    expect(envoyer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(DELAI_ANTI_REBOND);
    expect(envoyer).toHaveBeenCalledTimes(1);
    expect(envoyer).toHaveBeenCalledWith('/reunions/2/projets/P001', {
      pointsAbordes: 'Recette',
      traite: true,
    });
    expect(file.etat).toMatchObject({ enAttente: 0, horsLigne: false });
    expect(file.etat.derniereReussite).not.toBeNull();
  });

  it('une coupure réseau ne fait rien perdre : la saisie est rejouée au retour', async () => {
    const stockage = stockageMemoire();
    let reseau = false;
    const envoyer = vi.fn(() =>
      reseau ? Promise.resolve() : Promise.reject(new TypeError('Failed to fetch')),
    );
    const file = new FileEnregistrement('cle', envoyer, stockage);
    file.enregistrer('/r/P001', { pointsAbordes: 'Avant la coupure' });
    await vi.advanceTimersByTimeAsync(DELAI_ANTI_REBOND);
    expect(file.etat).toMatchObject({ horsLigne: true, enAttente: 1 });
    // Gardée dans le stockage local : survit à un rechargement
    expect(stockage.getItem('cle')).toContain('Avant la coupure');

    // Saisie pendant la coupure : la plus récente l'emporte
    file.enregistrer('/r/P001', { pointsAbordes: 'Pendant la coupure' }, 0);
    await vi.advanceTimersByTimeAsync(0);

    reseau = true;
    file.reprendre();
    await vi.advanceTimersByTimeAsync(0);
    expect(envoyer).toHaveBeenLastCalledWith('/r/P001', { pointsAbordes: 'Pendant la coupure' });
    expect(file.etat).toMatchObject({ horsLigne: false, enAttente: 0 });
    expect(stockage.getItem('cle')).toBeNull();
  });

  it('après un rechargement, la file reprend ce qui n’était pas parti', async () => {
    const stockage = stockageMemoire();
    stockage.setItem('cle', JSON.stringify({ '/r/P002': { blocagesEvoques: 'Serveur' } }));
    const envoyer = vi.fn(() => Promise.resolve());
    const file = new FileEnregistrement('cle', envoyer, stockage);
    expect(file.valeurEnAttente('/r/P002', 'blocagesEvoques')).toBe('Serveur');
    await vi.advanceTimersByTimeAsync(0);
    expect(envoyer).toHaveBeenCalledWith('/r/P002', { blocagesEvoques: 'Serveur' });
  });

  it('un refus de l’API n’est pas rejoué et il est signalé', async () => {
    const envoyer = vi.fn(() =>
      Promise.reject(
        new ErreurApi({
          statut: 422,
          code: 'REGLE_METIER',
          regle: 'RG-25',
          message: 'La réunion n° 2 est clôturée : elle n’est plus modifiable.',
        }),
      ),
    );
    const file = new FileEnregistrement('cle', envoyer, stockageMemoire());
    file.enregistrer('/r/P001', { traite: true }, 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(file.etat).toMatchObject({ enAttente: 0, horsLigne: false });
    expect(file.etat.erreur).toMatch(/clôturée/);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(envoyer).toHaveBeenCalledTimes(1);
  });
});
