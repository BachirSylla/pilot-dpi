import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type ActionDetail,
  estActionOuverte,
  type FiltresActions,
  type ModifierAction,
  type NouvelleAction,
  STATUTS_ACTION_OUVERTE,
} from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import {
  accesRefuse,
  entreeInvalide,
  introuvable,
  regleMetier,
} from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  type ActionCreee,
  type ActionStatutChange,
  EVENEMENT_ACTION_CREEE,
  EVENEMENT_ACTION_STATUT_CHANGE,
} from './actions.evenements.js';

type Moi = Pick<UtilisateurRequete, 'id' | 'role'>;

export const INCLURE_ACTION = {
  responsable: { select: { id: true, prenom: true, nom: true } },
  projet: { select: { code: true, nom: true } },
  reunionOrigine: { select: { numero: true, date: true } },
} satisfies Prisma.ActionInclude;

type ActionAvecContexte = Prisma.ActionGetPayload<{ include: typeof INCLURE_ACTION }>;

/** Données d'une action créée par un autre module (fiche projet, séance de réunion). */
export interface ActionACreer extends NouvelleAction {
  projetId?: string | null;
  reunionOrigineId?: string | null;
  decisionId?: string | null;
}

const jour = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Module propriétaire de `actions` (F5). Les autres modules créent des actions par
 * ce service, dans leur propre transaction (fiche : RG-07 ; réunion : « + Action »).
 */
@Injectable()
export class ActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly evenements: EventEmitter2,
  ) {}

  aujourdhui(): string {
    return dateDuJour(this.horloge.maintenant());
  }

  versDetail(a: ActionAvecContexte, aujourdhui = this.aujourdhui()): ActionDetail {
    return {
      id: a.id,
      libelle: a.libelle,
      description: a.description,
      statut: a.statut,
      echeance: jour(a.echeance),
      responsable: a.responsable,
      commentaire: a.commentaire,
      dateRealisation: a.dateRealisation?.toISOString() ?? null,
      projet: a.projet,
      reunionOrigine: a.reunionOrigine
        ? { numero: a.reunionOrigine.numero, date: a.reunionOrigine.date.toISOString() }
        : null,
      decisionId: a.decisionId,
      enRetard: estActionOuverte(a.statut) && jour(a.echeance) < aujourdhui,
      createdAt: a.createdAt.toISOString(),
    };
  }

  /** Lecture (tout le monde voit toutes les actions, docs/04-regles-metier.md §2). */
  async lister(moi: Moi, filtres: FiltresActions): Promise<ActionDetail[]> {
    const where: Prisma.ActionWhereInput = {};
    if (filtres.responsable) {
      where.responsableId = filtres.responsable === 'moi' ? moi.id : filtres.responsable;
    }
    if (filtres.statut === 'ouvertes') where.statut = { in: [...STATUTS_ACTION_OUVERTE] };
    else if (filtres.statut) where.statut = filtres.statut;
    if (filtres.projet) where.projet = { code: filtres.projet };
    if (filtres.reunion) where.reunionOrigine = { numero: filtres.reunion };
    return this.chercher(where);
  }

  /** Actions lues avec leur contexte, échéance la plus proche d'abord. */
  async chercher(where: Prisma.ActionWhereInput): Promise<ActionDetail[]> {
    const actions = await this.prisma.action.findMany({
      where,
      include: INCLURE_ACTION,
      orderBy: [{ echeance: 'asc' }, { createdAt: 'asc' }],
    });
    const aujourdhui = this.aujourdhui();
    return actions.map((a) => this.versDetail(a, aujourdhui));
  }

  /** Nombre d'actions non soldées liées au projet (RG-07). */
  nbOuvertesDuProjet(projetId: string, tx: ClientTransaction = this.prisma): Promise<number> {
    return tx.action.count({
      where: { projetId, statut: { in: [...STATUTS_ACTION_OUVERTE] } },
    });
  }

  /** Actions ouvertes dont l'utilisateur est responsable (désactivation, RG-15). */
  ouvertesDe(utilisateurId: string): Promise<ActionDetail[]> {
    return this.chercher({
      responsableId: utilisateurId,
      statut: { in: [...STATUTS_ACTION_OUVERTE] },
    });
  }

  /**
   * Confie des actions ouvertes à un autre responsable, dans la transaction de l'appelant
   * (RG-14 : changement de responsable d'un projet ; RG-15 : désactivation). Chaque action
   * doit être ouverte, appartenir à l'une des personnes `anciens` et, si `projetId` est
   * donné, à ce projet ; chaque nouveau responsable doit être actif.
   */
  async reaffecter(
    tx: ClientTransaction,
    reaffectations: { id: string; responsableId: string }[],
    contrainte: { anciens: string[]; projetId?: string; champ: string },
  ): Promise<void> {
    if (!reaffectations.length) return;
    const ids = [...new Set(reaffectations.map((r) => r.id))];
    const actions = await tx.action.findMany({
      where: { id: { in: ids } },
      select: { id: true, statut: true, responsableId: true, projetId: true },
    });
    const valides = actions.filter(
      (a) =>
        estActionOuverte(a.statut) &&
        contrainte.anciens.includes(a.responsableId) &&
        (!contrainte.projetId || a.projetId === contrainte.projetId),
    );
    if (valides.length !== ids.length) {
      throw entreeInvalide(
        'Une action à transférer n’est pas une action ouverte de la personne retirée.',
        [{ champ: contrainte.champ, message: 'Rechargez la page et choisissez à nouveau.' }],
      );
    }
    const nouveaux = [...new Set(reaffectations.map((r) => r.responsableId))];
    const actifs = await tx.utilisateur.count({ where: { id: { in: nouveaux }, actif: true } });
    if (actifs !== nouveaux.length) {
      throw entreeInvalide('Le nouveau responsable d’une action est introuvable ou désactivé.', [
        { champ: contrainte.champ, message: 'Choisissez un utilisateur actif.' },
      ]);
    }
    for (const r of reaffectations) {
      await tx.action.update({ where: { id: r.id }, data: { responsableId: r.responsableId } });
    }
  }

  /** Vérifie une action avant la transaction : responsable actif, échéance non passée. */
  async verifier(action: NouvelleAction, prefixe = 'nouvelleAction.'): Promise<void> {
    const responsable = await this.prisma.utilisateur.count({
      where: { id: action.responsableId, actif: true },
    });
    if (!responsable) {
      throw entreeInvalide('Le responsable de l’action est introuvable ou désactivé.', [
        { champ: `${prefixe}responsableId`, message: 'Choisissez un utilisateur actif.' },
      ]);
    }
    if (action.echeance < this.aujourdhui()) {
      throw entreeInvalide('L’échéance de l’action est déjà passée.', [
        { champ: `${prefixe}echeance`, message: 'Choisissez une date à venir.' },
      ]);
    }
  }

  /** Crée l'action dans la transaction de l'appelant (historisée par le trigger). */
  async creer(tx: ClientTransaction, action: ActionACreer): Promise<string> {
    const creee = await tx.action.create({
      data: {
        libelle: action.libelle,
        responsableId: action.responsableId,
        echeance: new Date(`${action.echeance}T00:00:00.000Z`),
        projetId: action.projetId ?? null,
        reunionOrigineId: action.reunionOrigineId ?? null,
        decisionId: action.decisionId ?? null,
      },
      select: { id: true },
    });
    return creee.id;
  }

  /** À appeler après la validation de la transaction de création. */
  signalerCreation(actionId: string): void {
    this.evenements.emit(EVENEMENT_ACTION_CREEE, { actionId } satisfies ActionCreee);
  }

  /** Création depuis la fiche d'un projet (RG-07). */
  async creerPourProjet(
    tx: ClientTransaction,
    projetId: string,
    action: NouvelleAction,
  ): Promise<string> {
    return this.creer(tx, { ...action, projetId });
  }

  async detail(id: string): Promise<ActionDetail> {
    const action = await this.prisma.action.findUnique({ where: { id }, include: INCLURE_ACTION });
    if (!action) throw introuvable('Cette action n’existe pas.');
    return this.versDetail(action);
  }

  /**
   * Changer le statut d'une action : le coordinateur pour toutes, chacun pour les siennes.
   * Échéance, libellé et responsable : le coordinateur seulement.
   * RG-27 : `ANNULEE` exige un commentaire ; `FAITE` enregistre `dateRealisation`.
   */
  async modifier(moi: Moi, id: string, donnees: ModifierAction): Promise<ActionDetail> {
    const action = await this.prisma.action.findUnique({ where: { id } });
    if (!action) throw introuvable('Cette action n’existe pas.');
    const estCoordinateur = moi.role === 'COORDINATEUR';
    if (!estCoordinateur && action.responsableId !== moi.id) {
      throw accesRefuse('Seul le responsable de l’action ou le coordinateur peut la modifier.');
    }
    const reserve = ['echeance', 'libelle', 'responsableId'] as const;
    if (!estCoordinateur && reserve.some((c) => donnees[c] !== undefined)) {
      throw accesRefuse('Seul le coordinateur change le libellé, le responsable ou l’échéance.');
    }
    const commentaire =
      donnees.commentaire === undefined ? action.commentaire : donnees.commentaire;
    if (donnees.statut === 'ANNULEE' && !commentaire) {
      throw regleMetier('RG-27', 'Expliquez pourquoi l’action est annulée.', [
        { champ: 'commentaire', message: 'Un commentaire est obligatoire pour annuler.' },
      ]);
    }
    if (donnees.responsableId) {
      await this.verifier(
        {
          libelle: action.libelle,
          responsableId: donnees.responsableId,
          echeance: this.aujourdhui(),
        },
        '',
      );
    }

    let dateRealisation: Date | null | undefined;
    if (donnees.statut === 'FAITE' && action.statut !== 'FAITE') {
      dateRealisation = this.horloge.maintenant();
    } else if (donnees.statut && donnees.statut !== 'FAITE') {
      dateRealisation = null;
    }

    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.action.update({
        where: { id },
        data: {
          statut: donnees.statut,
          commentaire: donnees.commentaire,
          echeance: donnees.echeance ? new Date(`${donnees.echeance}T00:00:00.000Z`) : undefined,
          libelle: donnees.libelle,
          responsableId: donnees.responsableId,
          dateRealisation,
        },
      }),
    );
    if (donnees.statut && donnees.statut !== action.statut) {
      this.evenements.emit(EVENEMENT_ACTION_STATUT_CHANGE, {
        actionId: id,
        ancien: action.statut,
        nouveau: donnees.statut,
      } satisfies ActionStatutChange);
    }
    return this.detail(id);
  }

  /** Suppression d'une action créée par erreur en séance (réunion en cours seulement). */
  async supprimer(tx: ClientTransaction, id: string): Promise<void> {
    await tx.action.delete({ where: { id } });
  }
}
