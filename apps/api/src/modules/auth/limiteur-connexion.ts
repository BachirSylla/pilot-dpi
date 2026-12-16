import { Injectable } from '@nestjs/common';
import { Horloge } from '../../commun/temps/horloge.js';

export const MAX_ECHECS = 5;
export const FENETRE_MS = 15 * 60_000;
export const BLOCAGE_MS = 15 * 60_000;

/**
 * F9 : après 5 échecs en 15 minutes pour une même adresse, la connexion est bloquée
 * 15 minutes. En mémoire : suffisant pour une seule instance de l'API.
 */
@Injectable()
export class LimiteurConnexion {
  private readonly echecs = new Map<string, number[]>();
  private readonly bloquesJusqua = new Map<string, number>();

  constructor(private readonly horloge: Horloge) {}

  /** Minutes restantes de blocage, ou 0. */
  minutesDeBlocage(cle: string): number {
    const fin = this.bloquesJusqua.get(cle);
    const maintenant = this.horloge.maintenant().getTime();
    if (!fin || fin <= maintenant) {
      this.bloquesJusqua.delete(cle);
      return 0;
    }
    return Math.ceil((fin - maintenant) / 60_000);
  }

  enregistrerEchec(cle: string): void {
    const maintenant = this.horloge.maintenant().getTime();
    const recents = (this.echecs.get(cle) ?? []).filter((t) => t > maintenant - FENETRE_MS);
    recents.push(maintenant);
    if (recents.length >= MAX_ECHECS) {
      this.bloquesJusqua.set(cle, maintenant + BLOCAGE_MS);
      this.echecs.delete(cle);
    } else {
      this.echecs.set(cle, recents);
    }
  }

  reinitialiser(cle: string): void {
    this.echecs.delete(cle);
    this.bloquesJusqua.delete(cle);
  }
}
