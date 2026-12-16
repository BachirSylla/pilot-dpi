import { Global, Injectable, Module } from '@nestjs/common';

/** Horloge injectable : remplacée par une horloge fixe dans les tests. */
@Injectable()
export class Horloge {
  maintenant(): Date {
    return new Date();
  }
}

@Global()
@Module({ providers: [Horloge], exports: [Horloge] })
export class HorlogeModule {}

/** Date du jour `AAAA-MM-JJ` dans un fuseau donné (par défaut Africa/Dakar). */
export function dateDuJour(maintenant: Date, fuseau = 'Africa/Dakar'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuseau }).format(maintenant);
}
