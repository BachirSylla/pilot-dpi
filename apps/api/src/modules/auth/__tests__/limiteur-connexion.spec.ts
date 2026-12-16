import type { Horloge } from '../../../commun/temps/horloge.js';
import { LimiteurConnexion } from '../limiteur-connexion.js';

describe('LimiteurConnexion (F9)', () => {
  let maintenant: Date;
  let limiteur: LimiteurConnexion;
  const horloge = { maintenant: () => maintenant } as Horloge;
  const minutes = (n: number) => new Date(maintenant.getTime() + n * 60_000);

  beforeEach(() => {
    maintenant = new Date('2026-12-16T09:00:00Z');
    limiteur = new LimiteurConnexion(horloge);
  });

  it('bloque 15 minutes après 5 échecs en 15 minutes', () => {
    for (let i = 0; i < 4; i++) limiteur.enregistrerEchec('a@ods.sn');
    expect(limiteur.minutesDeBlocage('a@ods.sn')).toBe(0);
    limiteur.enregistrerEchec('a@ods.sn');
    expect(limiteur.minutesDeBlocage('a@ods.sn')).toBe(15);
    maintenant = minutes(15);
    expect(limiteur.minutesDeBlocage('a@ods.sn')).toBe(0);
  });

  it('oublie les échecs de plus de 15 minutes', () => {
    for (let i = 0; i < 4; i++) limiteur.enregistrerEchec('a@ods.sn');
    maintenant = minutes(16);
    limiteur.enregistrerEchec('a@ods.sn');
    expect(limiteur.minutesDeBlocage('a@ods.sn')).toBe(0);
  });

  it('compte les échecs par adresse', () => {
    for (let i = 0; i < 5; i++) limiteur.enregistrerEchec('a@ods.sn');
    expect(limiteur.minutesDeBlocage('b@ods.sn')).toBe(0);
  });
});
