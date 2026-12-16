import { ENUMERATIONS } from '@pilot-dpi/contrats';
import * as Prisma from '../../generated/prisma/enums.js';

describe('Énumérations partagées', () => {
  it('reprennent exactement les valeurs du schéma Prisma, dans le même ordre', () => {
    const prisma = Prisma as unknown as Record<string, Record<string, string>>;
    for (const [nom, valeurs] of Object.entries(ENUMERATIONS)) {
      expect(Object.values(prisma[nom] ?? {}), nom).toEqual([...valeurs]);
    }
    const nomsPrisma = Object.keys(prisma).filter((k) => typeof prisma[k] === 'object');
    expect(nomsPrisma.sort()).toEqual(Object.keys(ENUMERATIONS).sort());
  });
});
