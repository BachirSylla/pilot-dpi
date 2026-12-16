import {
  formaterDate,
  formaterEcart,
  formaterMontant,
  formaterPourcent,
  formaterRelatif,
} from '../formats.ts';

const sansEspacesSpeciaux = (t: string) => t.replace(/[\u00a0\u202f]/g, ' ');

describe('formats d’affichage', () => {
  it('dates au format français', () => {
    expect(formaterDate('2026-12-15')).toBe('15 déc. 2026');
    expect(formaterDate(null)).toBe('—');
  });

  it('pourcentages et montants avec espaces insécables', () => {
    expect(formaterPourcent(98)).toBe('98\u202f%');
    expect(sansEspacesSpeciaux(formaterMontant(25_000_000))).toBe('25 000 000 FCFA');
  });

  it('écarts avec le vrai signe moins', () => {
    expect(formaterEcart(18)).toBe('+18');
    expect(formaterEcart(-4)).toBe('\u22124');
  });

  it('dates relatives', () => {
    const maintenant = new Date('2026-12-16T10:00:00Z');
    expect(formaterRelatif('2026-12-13T10:00:00Z', maintenant)).toBe('il y a 3 jours');
    expect(formaterRelatif(null, maintenant)).toBe('jamais');
  });
});
