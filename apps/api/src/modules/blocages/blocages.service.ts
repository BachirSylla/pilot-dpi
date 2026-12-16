import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  BlocageDetail,
  CreerBlocage,
  FiltresBlocages,
  ModifierBlocage,
} from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { accesRefuse, introuvable, regleMetier } from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import { Horloge } from '../../commun/temps/horloge.js';
import { EVENEMENT_PROJET_MIS_A_JOUR, type ProjetMisAJour } from '../projets/projets.evenements.js';
import { INCLURE_BLOCAGE, versBlocageDetail } from '../projets/projets.mapper.js';
import { ProjetsService } from '../projets/projets.service.js';

type Moi = Pick<UtilisateurRequete, 'id' | 'role'>;

/**
 * Module propriétaire de `blocages` et `blocage_projets`. Un blocage est `transverse`
 * dès qu'il ne touche pas exactement un projet (plusieurs projets, ou général).
 */
@Injectable()
export class BlocagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly projets: ProjetsService,
    private readonly evenements: EventEmitter2,
  ) {}

  async lister(filtres: FiltresBlocages): Promise<BlocageDetail[]> {
    const blocages = await this.prisma.blocage.findMany({
      where: { statut: filtres.statut, transverse: filtres.transverse },
      include: INCLURE_BLOCAGE,
      orderBy: [{ statut: 'asc' }, { dateOuverture: 'desc' }],
    });
    return blocages.map(versBlocageDetail);
  }

  async creer(moi: Moi, donnees: CreerBlocage): Promise<BlocageDetail> {
    if (!donnees.projets.length && moi.role !== 'COORDINATEUR') {
      throw accesRefuse('Un blocage général, sans projet, est créé par le coordinateur.');
    }
    const projets = await this.projets.projetsPourEcriture(donnees.projets, moi);
    const blocage = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.blocage.create({
        data: {
          libelle: donnees.libelle,
          description: donnees.description ?? null,
          categorie: donnees.categorie,
          transverse: projets.length !== 1,
          dateOuverture: this.horloge.maintenant(),
          projets: { create: projets.map((p) => ({ projetId: p.id })) },
        },
        include: INCLURE_BLOCAGE,
      }),
    );
    projets.forEach((p) => this.signaler(p.id, p.code));
    return versBlocageDetail(blocage);
  }

  /** Coordinateur, ou responsable de l'un des projets touchés. */
  async modifier(moi: Moi, id: string, donnees: ModifierBlocage): Promise<BlocageDetail> {
    const blocage = await this.charger(id);
    await this.verifierDroit(moi, blocage);

    let dateResolution: Date | null | undefined;
    if (donnees.statut === 'RESOLU' && blocage.statut !== 'RESOLU') {
      dateResolution = this.horloge.maintenant();
    }
    if (donnees.statut === 'OUVERT') dateResolution = null;

    const modifie = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.blocage.update({
        where: { id },
        data: {
          libelle: donnees.libelle,
          description: donnees.description,
          categorie: donnees.categorie,
          statut: donnees.statut,
          dateResolution,
        },
        include: INCLURE_BLOCAGE,
      }),
    );
    blocage.projets.forEach(({ projet }) => this.signaler(projet.id, projet.code));
    return versBlocageDetail(modifie);
  }

  /** Rattache un projet à un blocage existant (un blocage transverse touche un projet de plus). */
  async lier(moi: Moi, id: string, code: string): Promise<BlocageDetail> {
    const blocage = await this.charger(id);
    const [projet] = await this.projets.projetsPourEcriture([code], moi);
    if (blocage.projets.some((l) => l.projetId === projet!.id)) return versBlocageDetail(blocage);
    const modifie = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      await tx.blocageProjet.create({ data: { blocageId: id, projetId: projet!.id } });
      return this.recalculerTransverse(tx, id);
    });
    this.signaler(projet!.id, projet!.code);
    return versBlocageDetail(modifie);
  }

  async delier(moi: Moi, id: string, code: string): Promise<BlocageDetail> {
    const blocage = await this.charger(id);
    const [projet] = await this.projets.projetsPourEcriture([code], moi);
    if (!blocage.projets.some((l) => l.projetId === projet!.id)) {
      throw introuvable(`Le projet ${code} n'est pas touché par ce blocage.`);
    }
    if (blocage.projets.length === 1 && moi.role !== 'COORDINATEUR') {
      throw regleMetier(
        'BLOCAGE-PROJET',
        'C’est le seul projet touché par ce blocage : marquez-le résolu ou supprimez-le plutôt.',
      );
    }
    const modifie = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      await tx.blocageProjet.delete({
        where: { blocageId_projetId: { blocageId: id, projetId: projet!.id } },
      });
      return this.recalculerTransverse(tx, id);
    });
    this.signaler(projet!.id, projet!.code);
    return versBlocageDetail(modifie);
  }

  /** Coordinateur, ou responsable de tous les projets touchés. */
  async supprimer(moi: Moi, id: string): Promise<void> {
    const blocage = await this.charger(id);
    if (moi.role !== 'COORDINATEUR') {
      for (const { projet } of blocage.projets) {
        await this.projets.pourEcriture(projet.code, moi);
      }
      if (!blocage.projets.length) throw accesRefuse();
    }
    await this.prisma.executerEnTantQue(moi.id, (tx) => tx.blocage.delete({ where: { id } }));
    blocage.projets.forEach(({ projet }) => this.signaler(projet.id, projet.code));
  }

  // ---------------------------------------------------------------------------

  private async charger(id: string) {
    const blocage = await this.prisma.blocage.findUnique({
      where: { id },
      include: {
        projets: {
          include: { projet: { select: { id: true, code: true, nom: true } } },
          orderBy: { projet: { code: 'asc' } },
        },
      },
    });
    if (!blocage) throw introuvable('Ce blocage n’existe pas.');
    return blocage;
  }

  private async verifierDroit(
    moi: Moi,
    blocage: { projets: { projetId: string }[] },
  ): Promise<void> {
    const ok = await this.projets.peutMettreAJourUnDe(
      blocage.projets.map((l) => l.projetId),
      moi,
    );
    if (!ok) {
      throw accesRefuse(
        'Seuls le coordinateur et les responsables des projets touchés modifient ce blocage.',
      );
    }
  }

  private async recalculerTransverse(tx: ClientTransaction, id: string) {
    const nb = await tx.blocageProjet.count({ where: { blocageId: id } });
    return tx.blocage.update({
      where: { id },
      data: { transverse: nb !== 1 },
      include: INCLURE_BLOCAGE,
    });
  }

  private signaler(projetId: string, code: string): void {
    this.evenements.emit(EVENEMENT_PROJET_MIS_A_JOUR, { projetId, code } satisfies ProjetMisAJour);
  }
}
