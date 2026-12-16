import { describe, expect, it } from 'vitest';
import { comparer, estConcerne, ordreDePassage } from '../reunions.regles.js';

describe('Projets concernés par une réunion (§1)', () => {
  it('les projets non terminés sont toujours concernés', () => {
    for (const statut of ['NON_DEMARRE', 'EN_COURS', 'EN_MAINTENANCE', 'SUSPENDU'] as const) {
      expect(estConcerne(statut, null, false)).toBe(true);
    }
  });

  it('un projet terminé depuis la réunion précédente est concerné, pour annoncer sa fin', () => {
    expect(estConcerne('TERMINE', { statut: 'EN_COURS' }, true)).toBe(true);
    expect(estConcerne('TERMINE', null, true)).toBe(true);
  });

  it('un projet déjà terminé à la réunion précédente, ou sans réunion précédente, ne l’est pas', () => {
    expect(estConcerne('TERMINE', { statut: 'TERMINE' }, true)).toBe(false);
    expect(estConcerne('TERMINE', null, false)).toBe(false);
  });
});

describe('RG-22 : ordre de passage', () => {
  it('nouveaux, puis rouges, puis oranges, puis les autres, par code', () => {
    const projets = [
      { code: 'P001', meteo: 'VERT' as const, nouveau: false },
      { code: 'P002', meteo: 'ORANGE' as const, nouveau: false },
      { code: 'P003', meteo: null, nouveau: false },
      { code: 'P004', meteo: 'ROUGE' as const, nouveau: false },
      { code: 'P005', meteo: 'ROUGE' as const, nouveau: true },
      { code: 'P006', meteo: 'ROUGE' as const, nouveau: false },
      { code: 'P007', meteo: 'VERT' as const, nouveau: true },
    ];
    expect(ordreDePassage(projets).map((p) => p.code)).toEqual([
      'P005',
      'P007',
      'P004',
      'P006',
      'P002',
      'P001',
      'P003',
    ]);
  });
});

describe('Comparaison avec la réunion précédente (comme v_delta_projets)', () => {
  const avant = {
    statut: 'EN_COURS' as const,
    meteo: 'VERT' as const,
    avancement: 80,
    dateFinPrevue: '2027-03-15',
  };

  it('écart, glissement, météo dégradée', () => {
    expect(
      comparer({ ...avant, meteo: 'ROUGE', avancement: 98, dateFinPrevue: '2027-04-15' }, avant),
    ).toEqual({ ecartAvancement: 18, glissementJours: 31, recul: false, meteoDegradee: true });
  });

  it('un recul d’avancement est signalé', () => {
    expect(comparer({ ...avant, avancement: 76 }, avant)).toMatchObject({
      ecartAvancement: -4,
      recul: true,
      meteoDegradee: false,
    });
  });

  it('une météo qui s’améliore n’est pas une dégradation', () => {
    expect(comparer(avant, { ...avant, meteo: 'ORANGE' }).meteoDegradee).toBe(false);
  });

  it('sans réunion précédente, rien à comparer', () => {
    expect(comparer(avant, null)).toEqual({
      ecartAvancement: null,
      glissementJours: null,
      recul: false,
      meteoDegradee: false,
    });
  });
});
