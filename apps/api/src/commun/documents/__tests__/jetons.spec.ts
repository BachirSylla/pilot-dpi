import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { echapper, JETONS, paragraphes, policesIntegrees } from '../jetons.js';

describe('Jetons des documents', () => {
  it('reprennent exactement les valeurs du thème clair de docs/design/tokens.css', () => {
    const css = readFileSync(
      resolve(import.meta.dirname, '../../../../../../docs/design/tokens.css'),
      'utf8',
    );
    const clair = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
    for (const [nom, valeur] of Object.entries(JETONS)) {
      const trouve = new RegExp(`${nom}:\\s*(#[0-9a-fA-F]{6})`).exec(clair)?.[1];
      expect({ nom, valeur: trouve?.toLowerCase() }).toEqual({ nom, valeur });
    }
  });

  it('échappe le HTML et garde les retours à la ligne', () => {
    expect(echapper('<script>"x" & \'y\'</script>')).toBe(
      '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;',
    );
    expect(paragraphes('a\n<b>')).toBe('a<br>&lt;b&gt;');
  });

  it('intègre les polices sans appel réseau', () => {
    const polices = policesIntegrees();
    expect(polices).toContain("font-family:'PILOT Texte';font-weight:400");
    expect(polices).toContain("font-family:'PILOT Texte';font-weight:600");
    // Graisses fixes uniquement : pas de plage variable
    expect(polices).not.toMatch(/font-weight:\d+ \d+/);
    expect(polices).toContain('data:font/woff2;base64,');
    expect(polices).not.toMatch(/https?:/);
  });
});
