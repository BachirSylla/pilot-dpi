import {
  formaterDate,
  formaterDateCourte,
  formaterDateHeure,
  formaterEcart,
  formaterMontant,
  formaterPourcent,
  formaterRelatif,
  joursEntre,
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

describe('Dates de réunion', () => {
  it('date et heure d’une réunion, à Dakar', () => {
    expect(formaterDateHeure('2026-12-18T10:00:00.000Z')).toBe('ven. 18 déc. · 10 h 00');
  });

  it('date courte : sans l’année en cours, avec une autre année', () => {
    const maintenant = new Date('2026-12-16T12:00:00Z');
    expect(formaterDateCourte('2026-12-23', maintenant)).toBe('23 déc.');
    expect(formaterDateCourte('2027-04-15', maintenant)).toBe('15 avr. 2027');
  });

  it('jours entre deux dates', () => {
    expect(joursEntre('2027-03-15', '2027-04-15')).toBe(31);
  });
});
