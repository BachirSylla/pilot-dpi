import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type CanalNotification,
  DELAIS_NOUVEL_ESSAI_MINUTES,
  type FileNotifications,
  type NotificationResume,
  STATUTS_NOTIFICATION,
  type StatutNotification,
  TENTATIVES_MAX_NOTIFICATION,
  type TypeNotification,
} from '@pilot-dpi/contrats';
import { conflit, introuvable } from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import { Horloge } from '../../commun/temps/horloge.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { type AdaptateurCanal, CANAUX_NOTIFICATION, type PieceJointe } from './canaux.js';

export interface NouvelleNotification {
  destinataireId: string;
  type: TypeNotification;
  sujet: string;
  contenu: string;
  canal?: CanalNotification;
  /** Objet concerné ; sert aussi à éviter les doublons et à joindre des fichiers */
  entiteType?: string;
  entiteId?: string;
  planifieeAt?: Date;
}

/** Fournit les pièces jointes d'une notification à partir de son objet concerné. */
export type SourcePiecesJointes = (entiteId: string) => Promise<PieceJointe[]>;

const INCLURE = {
  destinataire: { select: { id: true, prenom: true, nom: true, email: true, actif: true } },
} satisfies Prisma.NotificationInclude;
type NotificationAvecDestinataire = Prisma.NotificationGetPayload<{ include: typeof INCLURE }>;

/** Nombre de notifications traitées par passage de la tâche d'envoi. */
const LOT = 50;

/**
 * Module propriétaire de `notifications` (F8, docs/04-regles-metier.md §5). Les autres
 * modules déposent leurs messages dans la file ; seule la tâche d'envoi parle aux canaux.
 */
@Injectable()
export class NotificationsService {
  private readonly journal = new Logger(NotificationsService.name);
  private readonly canaux: Map<CanalNotification, AdaptateurCanal>;
  private readonly sources = new Map<string, SourcePiecesJointes>();
  private envoiEnCours = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    @Inject(CANAUX_NOTIFICATION) canaux: AdaptateurCanal[],
  ) {
    this.canaux = new Map(canaux.map((c) => [c.canal, c]));
  }

  /** Un module déclare comment retrouver les fichiers joints à ses notifications. */
  declarerPiecesJointes(entiteType: string, source: SourcePiecesJointes): void {
    this.sources.set(entiteType, source);
  }

  async planifier(notifications: NouvelleNotification[], tx?: ClientTransaction): Promise<number> {
    if (!notifications.length) return 0;
    const maintenant = this.horloge.maintenant();
    const data = notifications.map((n) => ({
      destinataireId: n.destinataireId,
      type: n.type,
      canal: n.canal ?? 'EMAIL',
      sujet: n.sujet,
      contenu: n.contenu,
      entiteType: n.entiteType ?? null,
      entiteId: n.entiteId ?? null,
      planifieeAt: n.planifieeAt ?? maintenant,
    }));
    const { count } = tx
      ? await tx.notification.createMany({ data })
      : await this.prisma.executerEnTantQue(null, (t) => t.notification.createMany({ data }));
    return count;
  }

  /** Destinataires déjà prévenus pour ce type et cet objet (tâches relancées, idempotence). */
  async dejaPrevenus(type: TypeNotification, entiteType: string, entiteId: string) {
    const lignes = await this.prisma.notification.findMany({
      where: { type, entiteType, entiteId },
      select: { destinataireId: true },
    });
    return new Set(lignes.map((l) => l.destinataireId));
  }

  /**
   * Tâche d'envoi : notifications `EN_ATTENTE` dont l'heure est venue. Trois tentatives au
   * plus, espacées de 5 puis 30 minutes ; ensuite `ECHEC`, l'erreur est gardée.
   * Retourne le nombre de notifications envoyées.
   */
  async traiterFile(): Promise<number> {
    if (this.envoiEnCours) return 0;
    this.envoiEnCours = true;
    try {
      const dues = await this.prisma.notification.findMany({
        where: { statut: 'EN_ATTENTE', planifieeAt: { lte: this.horloge.maintenant() } },
        include: INCLURE,
        orderBy: { planifieeAt: 'asc' },
        take: LOT,
      });
      let envoyees = 0;
      for (const n of dues) if (await this.envoyer(n)) envoyees += 1;
      return envoyees;
    } finally {
      this.envoiEnCours = false;
    }
  }

  private async envoyer(n: NotificationAvecDestinataire): Promise<boolean> {
    const tentatives = n.tentatives + 1;
    try {
      if (!n.destinataire.actif) {
        await this.terminer(n.id, { statut: 'ECHEC', tentatives, erreur: 'Compte désactivé.' });
        return false;
      }
      const canal = this.canaux.get(n.canal);
      if (!canal) throw new Error(`Canal ${n.canal} non disponible.`);
      const source = n.entiteType ? this.sources.get(n.entiteType) : undefined;
      const piecesJointes = source && n.entiteId ? await source(n.entiteId) : [];
      await canal.envoyer({
        destinataire: n.destinataire,
        sujet: n.sujet,
        contenu: n.contenu,
        piecesJointes,
      });
      await this.terminer(n.id, {
        statut: 'ENVOYEE',
        tentatives,
        erreur: null,
        envoyeeAt: this.horloge.maintenant(),
      });
      return true;
    } catch (erreur) {
      const message = (erreur instanceof Error ? erreur.message : String(erreur)).slice(0, 1000);
      const delai = DELAIS_NOUVEL_ESSAI_MINUTES[tentatives - 1];
      const echec = tentatives >= TENTATIVES_MAX_NOTIFICATION || delai === undefined;
      this.journal.warn(`Notification ${n.id} (tentative ${tentatives}) : ${message}`);
      await this.terminer(n.id, {
        statut: echec ? 'ECHEC' : 'EN_ATTENTE',
        tentatives,
        erreur: message,
        planifieeAt: echec
          ? undefined
          : new Date(this.horloge.maintenant().getTime() + (delai ?? 0) * 60_000),
      });
      return false;
    }
  }

  private terminer(id: string, data: Prisma.NotificationUpdateInput) {
    return this.prisma.executerEnTantQue(null, (tx) =>
      tx.notification.update({ where: { id }, data }),
    );
  }

  // ---------------------------------------------------------------------------
  // Administration
  // ---------------------------------------------------------------------------

  async lister(statut?: StatutNotification): Promise<FileNotifications> {
    const [groupes, notifications] = await Promise.all([
      this.prisma.notification.groupBy({ by: ['statut'], _count: { _all: true } }),
      this.prisma.notification.findMany({
        where: statut ? { statut } : {},
        include: INCLURE,
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);
    const compteurs = Object.fromEntries(STATUTS_NOTIFICATION.map((s) => [s, 0])) as Record<
      StatutNotification,
      number
    >;
    for (const g of groupes) compteurs[g.statut] = g._count._all;
    return { compteurs, notifications: notifications.map(versResume) };
  }

  /** « Réessayer » : une notification en échec repart pour trois tentatives. */
  async reessayer(auteurId: string, id: string): Promise<NotificationResume> {
    const n = await this.prisma.notification.findUnique({ where: { id } });
    if (!n) throw introuvable('Cette notification n’existe pas.');
    if (n.statut !== 'ECHEC') throw conflit('Seule une notification en échec peut être réessayée.');
    const remise = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.notification.update({
        where: { id },
        data: { statut: 'EN_ATTENTE', tentatives: 0, planifieeAt: this.horloge.maintenant() },
        include: INCLURE,
      }),
    );
    return versResume(remise);
  }
}

function versResume(n: NotificationAvecDestinataire): NotificationResume {
  return {
    id: n.id,
    type: n.type,
    canal: n.canal,
    statut: n.statut,
    sujet: n.sujet,
    destinataire: {
      id: n.destinataire.id,
      prenom: n.destinataire.prenom,
      nom: n.destinataire.nom,
      email: n.destinataire.email,
    },
    tentatives: n.tentatives,
    erreur: n.erreur,
    planifieeAt: n.planifieeAt.toISOString(),
    envoyeeAt: n.envoyeeAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  };
}
