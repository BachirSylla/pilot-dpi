import { describe, expect, it } from 'vitest';
import { ReponseSanteSchema } from './sante.js';

describe('ReponseSanteSchema', () => {
  it('accepte une réponse valide', () => {
    const resultat = ReponseSanteSchema.safeParse({
      statut: 'ok',
      application: 'pilot-dpi-api',
      version: '0.0.0',
      horodatage: '2026-12-16T08:00:00.000Z',
    });
    expect(resultat.success).toBe(true);
  });

  it('refuse une date mal formée', () => {
    const resultat = ReponseSanteSchema.safeParse({
      statut: 'ok',
      application: 'pilot-dpi-api',
      version: '0.0.0',
      horodatage: 'hier',
    });
    expect(resultat.success).toBe(false);
  });
});
