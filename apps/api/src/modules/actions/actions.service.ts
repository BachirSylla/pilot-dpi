import { Injectable } from '@nestjs/common';
import { type NouvelleAction, STATUTS_ACTION_OUVERTE } from '@pilot-dpi/contrats';
import { entreeInvalide } from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';

/**
 * Module propriétaire de `actions`. À l'étape 2, seule la création depuis la fiche d'un
 * projet existe (RG-07) ; le cycle de vie complet arrive avec les réunions (étape 3).
 */
@Injectable()
export class ActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
  ) {}

  /** Nombre d'actions non soldées liées au projet (RG-07). */
  nbOuvertesDuProjet(projetId: string, tx: ClientTransaction = this.prisma): Promise<number> {
    return tx.action.count({
      where: { projetId, statut: { in: [...STATUTS_ACTION_OUVERTE] } },
    });
  }

  /** Vérifie une action avant la transaction : responsable actif, échéance non passée. */
  async verifier(action: NouvelleAction): Promise<void> {
    const responsable = await this.prisma.utilisateur.count({
      where: { id: action.responsableId, actif: true },
    });
    if (!responsable) {
      throw entreeInvalide('Le responsable de l’action est introuvable ou désactivé.', [
        { champ: 'nouvelleAction.responsableId', message: 'Choisissez un utilisateur actif.' },
      ]);
    }
    if (action.echeance < dateDuJour(this.horloge.maintenant())) {
      throw entreeInvalide('L’échéance de l’action est déjà passée.', [
        { champ: 'nouvelleAction.echeance', message: 'Choisissez une date à venir.' },
      ]);
    }
  }

  /** Crée l'action dans la transaction de l'appelant (historisée par le trigger). */
  async creerPourProjet(
    tx: ClientTransaction,
    projetId: string,
    action: NouvelleAction,
  ): Promise<void> {
    await tx.action.create({
      data: {
        libelle: action.libelle,
        responsableId: action.responsableId,
        echeance: new Date(`${action.echeance}T00:00:00.000Z`),
        projetId,
      },
    });
  }
}
