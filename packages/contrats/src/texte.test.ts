import { describe, expect, it } from 'vitest';
import { cleNomPersonne, nettoyerEspaces, nomComplet, normaliserTexte } from './texte.js';

describe('texte', () => {
  it('nettoie les espaces doubles et en fin de nom', () => {
    expect(nettoyerEspaces('  OSIGN  ASIN ')).toBe('OSIGN ASIN');
  });

  it('normalise sans casse ni accents', () => {
    expect(normaliserTexte('  Terminé ')).toBe('termine');
    expect(normaliserTexte('Non  DÉMARRÉ')).toBe('non demarre');
  });

  it("rapproche les noms quel que soit l'ordre, la casse et les accents", () => {
    expect(cleNomPersonne('Awa DIALLO')).toBe(cleNomPersonne('diallo awa'));
    expect(cleNomPersonne('Ndèye  GAYE')).toBe(cleNomPersonne('GAYE Ndeye'));
    expect(cleNomPersonne('Awa DIALLO')).not.toBe(cleNomPersonne('Awa DIOP'));
  });

  it('affiche les personnes en « Prénom NOM »', () => {
    expect(nomComplet({ prenom: 'Awa', nom: 'Diallo' })).toBe('Awa DIALLO');
  });
});
