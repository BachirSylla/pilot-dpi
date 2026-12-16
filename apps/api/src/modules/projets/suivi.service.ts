import { Injectable } from '@nestjs/common';
import {
  type CreerJalon,
  type CreerRisque,
  type JalonDetail,
  type ModifierJalon,
  type ModifierRisque,
  peutMettreAJourProjet,
  type RisqueDetail,
} from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { accesRefuse, introuvable, regleMetier } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import type { StatutJalon } from '../../generated/prisma/client.js';
import { EVENEMENT_PROJET_MIS_A_JOUR, type ProjetMisAJour } from './projets.evenements.js';
import { jour, versJalonDetail, versRisqueDetail } from './projets.mapper.js';
import { enDate, ProjetsService } from './projets.service.js';
import { EventEmitter2 } from '@nestjs/event-emitter';

type Moi = Pick<UtilisateurRequete, 'id' | 'role'>;

/** Jalons et risques d'un projet : mêmes droits que la mise à jour de la fiche. */
@Injectable()
export class SuiviService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly projets: ProjetsService,
    private readonly evenements: EventEmitter2,
  ) {}

  // --- Jalons ----------------------------------------------------------------

  async creerJalon(moi: Moi, code: string, donnees: CreerJalon): Promise<JalonDetail> {
    const projet = await this.projets.pourEcriture(code, moi);
    const jalon = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const dernier = await tx.jalon.aggregate({
        where: { projetId: projet.id },
        _max: { ordre: true },
      });
      return tx.jalon.create({
        data: {
          projetId: projet.id,
          libelle: donnees.libelle,
          ordre: donnees.ordre ?? (dernier._max.ordre ?? -1) + 1,
          dateDebut: enDate(donnees.dateDebut),
          dateFinPrevue: enDate(donnees.dateFinPrevue)!,
          statut: donnees.statut,
          dateFinReelle: this.finReelleJalon(donnees.statut, null),
        },
      });
    });
    this.signaler(projet.id, projet.code);
    return versJalonDetail(jalon);
  }

  async modifierJalon(moi: Moi, id: string, donnees: ModifierJalon): Promise<JalonDetail> {
    const jalon = await this.prisma.jalon.findUnique({
      where: { id },
      include: { projet: { include: { responsables: true } } },
    });
    if (!jalon) throw introuvable('Ce jalon n’existe pas.');
    this.verifierDroit(moi, jalon.projet.responsables);

    // Dates : la règle porte sur les valeurs finales (fusion avec l'existant)
    const dateDebut = donnees.dateDebut === undefined ? jour(jalon.dateDebut) : donnees.dateDebut;
    const dateFinPrevue = donnees.dateFinPrevue ?? jour(jalon.dateFinPrevue);
    if (dateDebut && dateFinPrevue && dateFinPrevue < dateDebut) {
      throw regleMetier(
        'RG-03',
        'La date de fin prévue d’un jalon ne peut pas être antérieure à sa date de début.',
        [{ champ: 'dateFinPrevue', message: 'Choisissez une date après le début.' }],
      );
    }
    const statut = donnees.statut ?? jalon.statut;
    const dateFinReelle =
      donnees.dateFinReelle !== undefined
        ? enDate(donnees.dateFinReelle)
        : this.finReelleJalon(statut, jalon.dateFinReelle);

    const modifie = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.jalon.update({
        where: { id },
        data: {
          libelle: donnees.libelle,
          ordre: donnees.ordre,
          statut: donnees.statut,
          dateDebut: donnees.dateDebut === undefined ? undefined : enDate(donnees.dateDebut),
          dateFinPrevue: donnees.dateFinPrevue ? enDate(donnees.dateFinPrevue)! : undefined,
          dateFinReelle,
        },
      }),
    );
    this.signaler(jalon.projetId, jalon.projet.code);
    return versJalonDetail(modifie);
  }

  async supprimerJalon(moi: Moi, id: string): Promise<void> {
    const jalon = await this.prisma.jalon.findUnique({
      where: { id },
      include: { projet: { include: { responsables: true } } },
    });
    if (!jalon) throw introuvable('Ce jalon n’existe pas.');
    this.verifierDroit(moi, jalon.projet.responsables);
    await this.prisma.executerEnTantQue(moi.id, (tx) => tx.jalon.delete({ where: { id } }));
    this.signaler(jalon.projetId, jalon.projet.code);
  }

  /** Un jalon atteint prend la date du jour comme fin réelle (comme RG-08 pour un projet). */
  private finReelleJalon(statut: StatutJalon, actuelle: Date | null): Date | null {
    if (statut !== 'ATTEINT') return null;
    return actuelle ?? enDate(dateDuJour(this.horloge.maintenant()));
  }

  // --- Risques ---------------------------------------------------------------

  async creerRisque(moi: Moi, code: string, donnees: CreerRisque): Promise<RisqueDetail> {
    const projet = await this.projets.pourEcriture(code, moi);
    const risque = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.risque.create({
        data: {
          projetId: projet.id,
          libelle: donnees.libelle,
          description: donnees.description ?? null,
          niveau: donnees.niveau,
          planTraitement: donnees.planTraitement ?? null,
          dateIdentification: this.horloge.maintenant(),
        },
      }),
    );
    this.signaler(projet.id, projet.code);
    return versRisqueDetail(risque);
  }

  async modifierRisque(moi: Moi, id: string, donnees: ModifierRisque): Promise<RisqueDetail> {
    const risque = await this.prisma.risque.findUnique({
      where: { id },
      include: { projet: { include: { responsables: true } } },
    });
    if (!risque) throw introuvable('Ce risque n’existe pas.');
    this.verifierDroit(moi, risque.projet.responsables);

    let dateCloture: Date | null | undefined;
    if (donnees.statut === 'CLOS' && risque.statut !== 'CLOS')
      dateCloture = this.horloge.maintenant();
    if (donnees.statut === 'OUVERT') dateCloture = null;

    const modifie = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.risque.update({
        where: { id },
        data: {
          libelle: donnees.libelle,
          description: donnees.description,
          niveau: donnees.niveau,
          planTraitement: donnees.planTraitement,
          statut: donnees.statut,
          dateCloture,
        },
      }),
    );
    this.signaler(risque.projetId, risque.projet.code);
    return versRisqueDetail(modifie);
  }

  async supprimerRisque(moi: Moi, id: string): Promise<void> {
    const risque = await this.prisma.risque.findUnique({
      where: { id },
      include: { projet: { include: { responsables: true } } },
    });
    if (!risque) throw introuvable('Ce risque n’existe pas.');
    this.verifierDroit(moi, risque.projet.responsables);
    await this.prisma.executerEnTantQue(moi.id, (tx) => tx.risque.delete({ where: { id } }));
    this.signaler(risque.projetId, risque.projet.code);
  }

  // ---------------------------------------------------------------------------

  private verifierDroit(moi: Moi, responsables: { utilisateurId: string }[]): void {
    if (
      !peutMettreAJourProjet(
        moi,
        responsables.map((r) => r.utilisateurId),
      )
    ) {
      throw accesRefuse('Vous ne pouvez mettre à jour que les projets dont vous êtes responsable.');
    }
  }

  private signaler(projetId: string, code: string): void {
    this.evenements.emit(EVENEMENT_PROJET_MIS_A_JOUR, { projetId, code } satisfies ProjetMisAJour);
  }
}
