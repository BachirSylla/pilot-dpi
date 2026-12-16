import { Injectable } from '@nestjs/common';
import type { CleParametre, ParametreResume } from '@pilot-dpi/contrats';
import { introuvable } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';

/** Module propriétaire de la table `parametres`, avec un cache en mémoire. */
@Injectable()
export class ParametresService {
  private cache?: Map<string, ParametreResume>;

  constructor(private readonly prisma: PrismaService) {}

  private async charger(): Promise<Map<string, ParametreResume>> {
    if (!this.cache) {
      const lignes = await this.prisma.parametre.findMany({ orderBy: { cle: 'asc' } });
      this.cache = new Map(
        lignes.map((p) => [p.cle, { cle: p.cle, valeur: p.valeur, description: p.description }]),
      );
    }
    return this.cache;
  }

  async lister(): Promise<ParametreResume[]> {
    return [...(await this.charger()).values()];
  }

  /** Lecture typée pour les autres modules (seuils d'alerte, délais de rappel). */
  async lireEntier(cle: CleParametre): Promise<number> {
    const parametre = (await this.charger()).get(cle);
    if (!parametre) throw new Error(`Paramètre ${cle} absent de la base`);
    return Number(parametre.valeur);
  }

  async modifier(auteurId: string, cle: CleParametre, valeur: string): Promise<ParametreResume> {
    if (!(await this.charger()).has(cle)) throw introuvable(`Paramètre ${cle} introuvable.`);
    const p = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.parametre.update({ where: { cle }, data: { valeur } }),
    );
    this.cache = undefined;
    return { cle: p.cle, valeur: p.valeur, description: p.description };
  }
}
