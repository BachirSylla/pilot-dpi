import { dureeEnMs, lireConfiguration } from '../configuration.js';

const ENV_VALIDE = {
  DATABASE_URL: 'postgresql://pilot:motdepasse@localhost:5433/pilot_dpi',
  JWT_SECRET: 'x'.repeat(32),
};

describe('Configuration', () => {
  it('applique les valeurs par défaut', () => {
    const config = lireConfiguration(ENV_VALIDE);
    expect(config).toMatchObject({ PORT: 3000, JWT_DUREE: '8h', SERVIR_WEB: false });
  });

  it('refuse de démarrer si une variable obligatoire manque ou est invalide', () => {
    expect(() => lireConfiguration({ ...ENV_VALIDE, JWT_SECRET: 'court' })).toThrow(/JWT_SECRET/);
    expect(() => lireConfiguration({ JWT_SECRET: 'x'.repeat(32) })).toThrow(/DATABASE_URL/);
  });

  it('active le service du web par SERVIR_WEB=true', () => {
    expect(lireConfiguration({ ...ENV_VALIDE, SERVIR_WEB: 'true' }).SERVIR_WEB).toBe(true);
  });

  it('cookie sécurisé par défaut en production, désactivable pour un réseau interne en HTTP', () => {
    expect(lireConfiguration(ENV_VALIDE).COOKIE_SECURISE).toBe(false);
    expect(lireConfiguration({ ...ENV_VALIDE, NODE_ENV: 'production' }).COOKIE_SECURISE).toBe(true);
    expect(
      lireConfiguration({ ...ENV_VALIDE, NODE_ENV: 'production', COOKIE_SECURISE: 'false' })
        .COOKIE_SECURISE,
    ).toBe(false);
    expect(lireConfiguration({ ...ENV_VALIDE, COOKIE_SECURISE: '' }).COOKIE_SECURISE).toBe(false);
  });

  it('URL_WEB : sinon l’adresse publique fournie par Render', () => {
    const render = { ...ENV_VALIDE, RENDER_EXTERNAL_URL: 'https://pilot-dpi-test.onrender.com' };
    expect(lireConfiguration(render).URL_WEB).toBe('https://pilot-dpi-test.onrender.com');
    expect(lireConfiguration({ ...render, URL_WEB: 'https://pilot.ods.sn' }).URL_WEB).toBe(
      'https://pilot.ods.sn',
    );
  });

  it('convertit la durée de session', () => {
    expect(dureeEnMs('8h')).toBe(8 * 3_600_000);
  });
});
