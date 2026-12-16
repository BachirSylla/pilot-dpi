import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type ActionDetail,
  type ActionsPrecedentes,
  type BilanCloture,
  type BlocageTransverse,
  type ChangerPresence,
  type CreerActionReunion,
  type CreerDecision,
  type CreerPointDivers,
  type DecisionDetail,
  type EtatProjet,
  type ListeReunions,
  type ModifierDecision,
  type ModifierPointDivers,
  type ModifierReunion,
  type NotesProjet,
  type PlanifierReunion,
  type PointDiversDetail,
  type ProjetEnSeance,
  type ReunionDetail,
  type ReunionResume,
  type SeanceReunion,
  STATUTS_ACTION_OUVERTE,
} from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { conflit, entreeInvalide, introuvable, regleMetier } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { Horloge } from '../../commun/temps/horloge.js';
import type { Prisma, Reunion, StatutReunion } from '../../generated/prisma/client.js';
import { ActionsService } from '../actions/actions.service.js';
import {
  EVENEMENT_REUNION_CLOTUREE,
  EVENEMENT_REUNION_PLANIFIEE,
  type ReunionCloturee,
  type ReunionPlanifiee,
} from './reunions.evenements.js';
import { comparer, estConcerne, ordreDePassage } from './reunions.regles.js';

type Moi = Pick<UtilisateurRequete, 'id' | 'role'>;

const PERSONNE = { select: { id: true, prenom: true, nom: true } } as const;
const jour = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const INCLURE_RESUME = {
  animateur: PERSONNE,
  _count: { select: { pointsProjets: true, decisions: true, actions: true } },
} satisfies Prisma.ReunionInclude;

const INCLURE_DETAIL = {
  ...INCLURE_RESUME,
  secretaire: PERSONNE,
  reunionPrecedente: { select: { numero: true, date: true } },
  participations: {
    include: { utilisateur: PERSONNE },
    orderBy: [{ utilisateur: { nom: 'asc' } }, { utilisateur: { prenom: 'asc' } }],
  },
} satisfies Prisma.ReunionInclude;

type ReunionAvecResume = Prisma.ReunionGetPayload<{ include: typeof INCLURE_RESUME }>;
type ReunionAvecDetail = Prisma.ReunionGetPayload<{ include: typeof INCLURE_DETAIL }>;

/** Clé du verrou consultatif qui sérialise les ouvertures de réunion (RG-20). */
const VERROU_OUVERTURE = 2026_0003;

/**
 * Module propriétaire de `reunions`, `participations_reunion`, `points_projet_reunion`,
 * `points_divers`, `snapshots_projet` (par `cloturer_reunion()`) et `decisions`.
 * Les actions passent par le module actions.
 */
@Injectable()
export class ReunionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly actions: ActionsService,
    private readonly evenements: EventEmitter2,
  ) {}

  // ---------------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------------

  async lister(): Promise<ListeReunions> {
    const reunions = await this.prisma.reunion.findMany({
      include: INCLURE_RESUME,
      orderBy: { date: 'desc' },
    });
    const traites = await this.traitesParReunion(reunions.map((r) => r.id));
    const resumes = reunions.map((r) => this.versResume(r, traites.get(r.id) ?? 0));
    return {
      enCours: resumes.find((r) => r.statut === 'EN_COURS') ?? null,
      planifiees: resumes.filter((r) => r.statut === 'PLANIFIEE').reverse(),
      passees: resumes.filter((r) => r.statut === 'CLOTUREE' || r.statut === 'ANNULEE'),
    };
  }

  async detail(numero: number): Promise<ReunionDetail> {
    const reunion = await this.prisma.reunion.findUnique({
      where: { numero },
      include: INCLURE_DETAIL,
    });
    if (!reunion) throw introuvable(`La réunion n° ${numero} n'existe pas.`);
    const traites = await this.traitesParReunion([reunion.id]);
    return this.versDetail(reunion, traites.get(reunion.id) ?? 0);
  }

  /** Tout l'écran de réunion (F3). Une réunion planifiée n'a pas encore de séance. */
  async seance(numero: number): Promise<SeanceReunion> {
    const reunion = await this.detail(numero);
    if (reunion.statut === 'PLANIFIEE' || reunion.statut === 'ANNULEE') {
      throw conflit(`La réunion n° ${numero} n'est pas ouverte.`);
    }
    const brute = await this.prisma.reunion.findUniqueOrThrow({ where: { numero } });
    const [projets, actionsPrecedentes, blocagesTransverses, pointsDivers, decisions, actions] =
      await Promise.all([
        this.projetsEnSeance(brute),
        this.actionsPrecedentes(brute),
        this.blocagesTransverses(),
        this.pointsDivers(brute.id),
        this.decisions(brute.id),
        this.actions.chercher({ reunionOrigineId: brute.id }),
      ]);
    return {
      reunion,
      projets,
      actionsPrecedentes,
      blocagesTransverses,
      pointsDivers,
      decisions,
      actions,
    };
  }

  // ---------------------------------------------------------------------------
  // Planification (coordinateur)
  // ---------------------------------------------------------------------------

  async planifier(moi: Moi, donnees: PlanifierReunion): Promise<ReunionDetail> {
    const invites = donnees.participants.length
      ? await this.utilisateursActifs(donnees.participants)
      : (
          await this.prisma.utilisateur.findMany({ where: { actif: true }, select: { id: true } })
        ).map((u) => u.id);
    if (donnees.secretaireId) await this.utilisateursActifs([donnees.secretaireId]);
    const reunion = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.reunion.create({
        data: {
          titre: donnees.titre,
          date: new Date(donnees.date),
          lieu: donnees.lieu ?? null,
          ordreDuJour: donnees.ordreDuJour ?? null,
          animateurId: moi.id,
          secretaireId: donnees.secretaireId ?? null,
          participations: { create: invites.map((utilisateurId) => ({ utilisateurId })) },
        },
      }),
    );
    this.evenements.emit(EVENEMENT_REUNION_PLANIFIEE, {
      reunionId: reunion.id,
      numero: reunion.numero,
    } satisfies ReunionPlanifiee);
    return this.detail(reunion.numero);
  }

  async modifier(moi: Moi, numero: number, donnees: ModifierReunion): Promise<ReunionDetail> {
    const reunion = await this.charger(numero);
    if (reunion.statut !== 'PLANIFIEE') {
      this.exigerModifiable(reunion);
      if (donnees.annulee) throw conflit('Une réunion ouverte ne peut plus être annulée.');
    }
    if (donnees.secretaireId) await this.utilisateursActifs([donnees.secretaireId]);
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.reunion.update({
        where: { id: reunion.id },
        data: {
          titre: donnees.titre,
          date: donnees.date ? new Date(donnees.date) : undefined,
          lieu: donnees.lieu,
          ordreDuJour: donnees.ordreDuJour,
          secretaireId: donnees.secretaireId,
          statut: donnees.annulee ? 'ANNULEE' : undefined,
        },
      }),
    );
    const dateChangee =
      donnees.date !== undefined && new Date(donnees.date).getTime() !== reunion.date.getTime();
    if (dateChangee && !donnees.annulee && reunion.statut === 'PLANIFIEE') {
      this.evenements.emit(EVENEMENT_REUNION_PLANIFIEE, {
        reunionId: reunion.id,
        numero,
        reprogrammee: true,
      } satisfies ReunionPlanifiee);
    }
    return this.detail(numero);
  }

  async ajouterParticipant(
    moi: Moi,
    numero: number,
    utilisateurId: string,
  ): Promise<ReunionDetail> {
    const reunion = await this.charger(numero);
    this.exigerModifiable(reunion);
    await this.utilisateursActifs([utilisateurId]);
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.participationReunion.upsert({
        where: { reunionId_utilisateurId: { reunionId: reunion.id, utilisateurId } },
        create: { reunionId: reunion.id, utilisateurId },
        update: {},
      }),
    );
    return this.detail(numero);
  }

  async retirerParticipant(
    moi: Moi,
    numero: number,
    utilisateurId: string,
  ): Promise<ReunionDetail> {
    const reunion = await this.charger(numero);
    this.exigerModifiable(reunion);
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.participationReunion.deleteMany({ where: { reunionId: reunion.id, utilisateurId } }),
    );
    return this.detail(numero);
  }

  /** Présents, absents, excusés (avant ou pendant la séance). */
  async changerPresence(
    moi: Moi,
    numero: number,
    utilisateurId: string,
    { presence }: ChangerPresence,
  ): Promise<ReunionDetail> {
    const reunion = await this.charger(numero);
    this.exigerModifiable(reunion);
    const { count } = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.participationReunion.updateMany({
        where: { reunionId: reunion.id, utilisateurId },
        data: { presence },
      }),
    );
    if (!count) throw introuvable('Cette personne n’est pas invitée à la réunion.');
    return this.detail(numero);
  }

  // ---------------------------------------------------------------------------
  // Ouverture (RG-20, RG-21, RG-22)
  // ---------------------------------------------------------------------------

  async ouvrir(moi: Moi, numero: number): Promise<SeanceReunion> {
    const reunion = await this.charger(numero);
    if (reunion.statut === 'EN_COURS') return this.seance(numero);
    if (reunion.statut !== 'PLANIFIEE') {
      throw conflit(
        `La réunion n° ${numero} est ${reunion.statut === 'CLOTUREE' ? 'clôturée' : 'annulée'}.`,
      );
    }

    await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      // RG-20 : une seule réunion en cours, même si deux ouvertures arrivent ensemble
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_OUVERTURE})`;
      const enCours = await tx.reunion.findFirst({
        where: { statut: 'EN_COURS' },
        select: { numero: true },
      });
      if (enCours) {
        throw conflit(
          `La réunion n° ${enCours.numero} est déjà en cours : clôturez-la avant d’en ouvrir une autre.`,
        );
      }

      // RG-21 : la référence du delta est figée à l'ouverture
      const precedente = await tx.reunion.findFirst({
        where: { statut: 'CLOTUREE' },
        orderBy: [{ date: 'desc' }, { numero: 'desc' }],
        select: { id: true },
      });
      const projets = await tx.projet.findMany({
        select: { id: true, code: true, statut: true, meteo: true },
      });
      const photos = precedente
        ? new Map(
            (
              await tx.snapshotProjet.findMany({
                where: { reunionId: precedente.id },
                select: { projetId: true, statut: true },
              })
            ).map((s) => [s.projetId, s]),
          )
        : new Map<string, { statut: EtatProjet['statut'] }>();
      const concernes = projets
        .filter((p) => estConcerne(p.statut, photos.get(p.id) ?? null, !!precedente))
        .map((p) => ({ ...p, nouveau: !!precedente && !photos.has(p.id) }));

      await tx.reunion.update({
        where: { id: reunion.id },
        data: {
          statut: 'EN_COURS',
          ouverteAt: this.horloge.maintenant(),
          reunionPrecedenteId: precedente?.id ?? null,
        },
      });
      await tx.pointProjetReunion.createMany({
        data: ordreDePassage(concernes).map((p, i) => ({
          reunionId: reunion.id,
          projetId: p.id,
          ordre: i + 1,
        })),
      });
    });
    return this.seance(numero);
  }

  /** RG-22 : l'animateur réordonne le passage. */
  async reordonner(moi: Moi, numero: number, codes: string[]): Promise<SeanceReunion> {
    const reunion = await this.chargerEnCours(numero);
    const points = await this.prisma.pointProjetReunion.findMany({
      where: { reunionId: reunion.id },
      select: { id: true, projet: { select: { code: true } } },
    });
    const parCode = new Map(points.map((p) => [p.projet.code, p.id]));
    if (
      codes.length !== points.length ||
      new Set(codes).size !== codes.length ||
      codes.some((c) => !parCode.has(c))
    ) {
      throw entreeInvalide('L’ordre doit reprendre chaque projet de la réunion, une seule fois.', [
        { champ: 'codes', message: 'Liste incomplète ou inconnue.' },
      ]);
    }
    await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      for (const [i, code] of codes.entries()) {
        await tx.pointProjetReunion.update({
          where: { id: parCode.get(code)! },
          data: { ordre: i + 1 },
        });
      }
    });
    return this.seance(numero);
  }

  // ---------------------------------------------------------------------------
  // Saisie en séance
  // ---------------------------------------------------------------------------

  /** Notes d'un projet, enregistrées automatiquement (idempotent : rejouable hors ligne). */
  async noterProjet(moi: Moi, numero: number, code: string, notes: NotesProjet): Promise<void> {
    const reunion = await this.chargerEnCours(numero);
    const { count } = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.pointProjetReunion.updateMany({
        where: { reunionId: reunion.id, projet: { code: code.toUpperCase() } },
        data: {
          pointsAbordes: notes.pointsAbordes,
          blocagesEvoques: notes.blocagesEvoques,
          traite: notes.traite,
        },
      }),
    );
    if (!count)
      throw introuvable(`Le projet ${code} ne fait pas partie de la réunion n° ${numero}.`);
  }

  async creerDecision(moi: Moi, numero: number, donnees: CreerDecision): Promise<DecisionDetail> {
    const reunion = await this.chargerEnCours(numero);
    const projetId = donnees.projet ? await this.idProjet(donnees.projet) : null;
    const decision = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.decision.create({
        data: {
          reunionId: reunion.id,
          projetId,
          libelle: donnees.libelle,
          description: donnees.description ?? null,
        },
        include: { projet: { select: { code: true, nom: true } } },
      }),
    );
    return this.versDecision(decision);
  }

  async modifierDecision(
    moi: Moi,
    numero: number,
    id: string,
    donnees: ModifierDecision,
  ): Promise<DecisionDetail> {
    const reunion = await this.chargerEnCours(numero);
    await this.decisionDeLaReunion(reunion.id, id);
    const decision = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.decision.update({
        where: { id },
        data: { libelle: donnees.libelle, description: donnees.description },
        include: { projet: { select: { code: true, nom: true } } },
      }),
    );
    return this.versDecision(decision);
  }

  async supprimerDecision(moi: Moi, numero: number, id: string): Promise<void> {
    const reunion = await this.chargerEnCours(numero);
    await this.decisionDeLaReunion(reunion.id, id);
    await this.prisma.executerEnTantQue(moi.id, (tx) => tx.decision.delete({ where: { id } }));
  }

  /** « + Action » en séance : l'action naît dans la réunion, liée au projet et à la décision. */
  async creerAction(moi: Moi, numero: number, donnees: CreerActionReunion): Promise<ActionDetail> {
    const reunion = await this.chargerEnCours(numero);
    await this.actions.verifier(donnees, '');
    const projetId = donnees.projet ? await this.idProjet(donnees.projet) : null;
    if (donnees.decisionId) await this.decisionDeLaReunion(reunion.id, donnees.decisionId);
    const id = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      this.actions.creer(tx, {
        libelle: donnees.libelle,
        responsableId: donnees.responsableId,
        echeance: donnees.echeance,
        projetId,
        reunionOrigineId: reunion.id,
        decisionId: donnees.decisionId ?? null,
      }),
    );
    this.actions.signalerCreation(id);
    return this.actions.detail(id);
  }

  /** Retirer une action saisie par erreur pendant la séance. */
  async supprimerAction(moi: Moi, numero: number, id: string): Promise<void> {
    const reunion = await this.chargerEnCours(numero);
    const action = await this.prisma.action.findUnique({
      where: { id },
      select: { reunionOrigineId: true },
    });
    if (action?.reunionOrigineId !== reunion.id) {
      throw introuvable('Cette action n’a pas été créée pendant cette réunion.');
    }
    await this.prisma.executerEnTantQue(moi.id, (tx) => this.actions.supprimer(tx, id));
  }

  async creerPointDivers(
    moi: Moi,
    numero: number,
    donnees: CreerPointDivers,
  ): Promise<PointDiversDetail> {
    const reunion = await this.chargerEnCours(numero);
    const point = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const dernier = await tx.pointDivers.aggregate({
        where: { reunionId: reunion.id },
        _max: { ordre: true },
      });
      return tx.pointDivers.create({
        data: {
          reunionId: reunion.id,
          ordre: (dernier._max.ordre ?? 0) + 1,
          sujet: donnees.sujet,
          contenu: donnees.contenu ?? null,
        },
      });
    });
    return this.versPointDivers(point);
  }

  async modifierPointDivers(
    moi: Moi,
    numero: number,
    id: string,
    donnees: ModifierPointDivers,
  ): Promise<PointDiversDetail> {
    const reunion = await this.chargerEnCours(numero);
    const { count } = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.pointDivers.updateMany({
        where: { id, reunionId: reunion.id },
        data: { sujet: donnees.sujet, contenu: donnees.contenu },
      }),
    );
    if (!count) throw introuvable('Ce point divers n’existe pas.');
    return this.versPointDivers(await this.prisma.pointDivers.findUniqueOrThrow({ where: { id } }));
  }

  async supprimerPointDivers(moi: Moi, numero: number, id: string): Promise<void> {
    const reunion = await this.chargerEnCours(numero);
    const { count } = await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.pointDivers.deleteMany({ where: { id, reunionId: reunion.id } }),
    );
    if (!count) throw introuvable('Ce point divers n’existe pas.');
  }

  // ---------------------------------------------------------------------------
  // Clôture (RG-23, RG-24)
  // ---------------------------------------------------------------------------

  /**
   * RG-23 : possible même si des projets ne sont pas traités (le bilan les liste).
   * RG-24 : `cloturer_reunion()` photographie tous les projets et passe à `CLOTUREE`,
   * puis l'événement `reunion.cloturee` est émis.
   */
  async cloturer(moi: Moi, numero: number): Promise<BilanCloture> {
    const reunion = await this.chargerEnCours(numero);
    const projetsPhotographies = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const [{ nb }] = await tx.$queryRaw<[{ nb: number }]>`
        SELECT cloturer_reunion(${reunion.id}::uuid) AS nb`;
      return Number(nb);
    });
    this.evenements.emit(EVENEMENT_REUNION_CLOTUREE, {
      reunionId: reunion.id,
      numero,
    } satisfies ReunionCloturee);

    const points = await this.prisma.pointProjetReunion.findMany({
      where: { reunionId: reunion.id },
      select: { traite: true, ordre: true, projet: { select: { code: true, nom: true } } },
      orderBy: { ordre: 'asc' },
    });
    const [decisions, actions] = await Promise.all([
      this.prisma.decision.count({ where: { reunionId: reunion.id } }),
      this.prisma.action.count({ where: { reunionOrigineId: reunion.id } }),
    ]);
    return {
      numero,
      projetsPhotographies,
      traites: points.filter((p) => p.traite).length,
      nonTraites: points.filter((p) => !p.traite).map((p) => p.projet),
      decisions,
      actions,
    };
  }

  // ---------------------------------------------------------------------------
  // Contenu de la séance
  // ---------------------------------------------------------------------------

  /**
   * Projets dans l'ordre de passage, comparés à la réunion précédente comme le fait
   * `v_delta_projets`. Réunion en cours : état actuel ; réunion clôturée : sa photo.
   */
  private async projetsEnSeance(reunion: Reunion): Promise<ProjetEnSeance[]> {
    const points = await this.prisma.pointProjetReunion.findMany({
      where: { reunionId: reunion.id },
      orderBy: { ordre: 'asc' },
      include: {
        projet: {
          include: {
            client: { select: { nom: true, sigle: true } },
            responsables: { include: { utilisateur: PERSONNE } },
            risques: { where: { statut: 'OUVERT' }, orderBy: { niveau: 'desc' } },
            blocages: {
              where: { blocage: { statut: 'OUVERT' } },
              include: { blocage: { include: { _count: { select: { projets: true } } } } },
            },
          },
        },
      },
    });
    const ids = points.map((p) => p.projetId);
    const [photosAvant, photosCloture, actionsOuvertes] = await Promise.all([
      this.photos(reunion.reunionPrecedenteId, ids),
      reunion.statut === 'CLOTUREE' ? this.photos(reunion.id, ids) : Promise.resolve(null),
      this.actions.chercher({ projetId: { in: ids }, statut: { in: [...STATUTS_ACTION_OUVERTE] } }),
    ]);
    const precedente = reunion.reunionPrecedenteId
      ? await this.prisma.reunion.findUnique({
          where: { id: reunion.reunionPrecedenteId },
          select: { clotureeAt: true },
        })
      : null;
    const depuis = precedente?.clotureeAt ?? null;

    return points.map((point) => {
      const p = point.projet;
      const photo = photosCloture?.get(p.id);
      const etat: EtatProjet = photo ?? {
        statut: p.statut,
        meteo: p.meteo,
        avancement: p.avancement,
        dateFinPrevue: jour(p.dateFinPrevue),
      };
      const avant = photosAvant.get(p.id) ?? null;
      return {
        code: p.code,
        nom: p.nom,
        client: p.client?.sigle ?? p.client?.nom ?? null,
        responsables: [...p.responsables]
          .sort((a, b) => Number(b.principal) - Number(a.principal))
          .map((r) => ({ ...r.utilisateur, principal: r.principal })),
        etat,
        avant,
        nouveau: !!reunion.reunionPrecedenteId && !avant,
        ...comparer(etat, avant),
        faitMarquant: photo ? photo.faitMarquant : p.faitMarquant,
        ordre: point.ordre,
        pointsAbordes: point.pointsAbordes,
        blocagesEvoques: point.blocagesEvoques,
        traite: point.traite,
        risquesOuverts: p.risques.map((r) => ({
          id: r.id,
          libelle: r.libelle,
          niveau: r.niveau,
          nouveau: !!depuis && r.dateIdentification > depuis,
        })),
        blocagesOuverts: p.blocages.map(({ blocage }) => ({
          id: blocage.id,
          libelle: blocage.libelle,
          transverse: blocage.transverse,
          nbProjets: blocage._count.projets,
        })),
        actionsOuvertes: actionsOuvertes.filter((a) => a.projet?.code === p.code),
      };
    });
  }

  private async photos(reunionId: string | null, projetIds: string[]) {
    const resultat = new Map<string, EtatProjet & { faitMarquant: string | null }>();
    if (!reunionId) return resultat;
    const photos = await this.prisma.snapshotProjet.findMany({
      where: { reunionId, projetId: { in: projetIds } },
    });
    for (const s of photos) {
      resultat.set(s.projetId, {
        statut: s.statut,
        meteo: s.meteo,
        avancement: s.avancement,
        dateFinPrevue: jour(s.dateFinPrevue),
        faitMarquant: s.faitMarquant,
      });
    }
    return resultat;
  }

  /** RG-26 : actions non soldées d'avant la réunion, et bilan de la réunion précédente. */
  private async actionsPrecedentes(reunion: Reunion): Promise<ActionsPrecedentes> {
    const precedente = reunion.reunionPrecedenteId
      ? await this.prisma.reunion.findUnique({
          where: { id: reunion.reunionPrecedenteId },
          select: { id: true, numero: true, date: true },
        })
      : null;
    const [ouvertes, dePrecedente] = await Promise.all([
      this.actions.chercher({
        statut: { in: [...STATUTS_ACTION_OUVERTE] },
        createdAt: { lt: reunion.ouverteAt ?? this.horloge.maintenant() },
        OR: [{ reunionOrigineId: null }, { reunionOrigineId: { not: reunion.id } }],
      }),
      precedente ? this.actions.chercher({ reunionOrigineId: precedente.id }) : Promise.resolve([]),
    ]);
    const bilan = { faites: 0, enCours: 0, aFaire: 0, enRetard: 0, annulees: 0 };
    for (const a of dePrecedente) {
      if (a.enRetard) bilan.enRetard++;
      else if (a.statut === 'FAITE') bilan.faites++;
      else if (a.statut === 'EN_COURS') bilan.enCours++;
      else if (a.statut === 'A_FAIRE') bilan.aFaire++;
      else bilan.annulees++;
    }
    return {
      reunion: precedente
        ? { numero: precedente.numero, date: precedente.date.toISOString() }
        : null,
      bilan,
      ouvertes: [...ouvertes].sort((a, b) => Number(b.enRetard) - Number(a.enRetard)),
    };
  }

  /** Blocages ouverts communs à plusieurs projets (ou généraux) : lecture du module blocages. */
  private async blocagesTransverses(): Promise<BlocageTransverse[]> {
    const blocages = await this.prisma.blocage.findMany({
      where: { statut: 'OUVERT', transverse: true },
      include: {
        projets: {
          include: { projet: { select: { code: true, nom: true } } },
          orderBy: { projet: { code: 'asc' } },
        },
      },
      orderBy: { dateOuverture: 'asc' },
    });
    return blocages.map((b) => ({
      id: b.id,
      libelle: b.libelle,
      categorie: b.categorie,
      dateOuverture: b.dateOuverture.toISOString(),
      projets: b.projets.map((l) => l.projet),
    }));
  }

  private async pointsDivers(reunionId: string): Promise<PointDiversDetail[]> {
    const points = await this.prisma.pointDivers.findMany({
      where: { reunionId },
      orderBy: { ordre: 'asc' },
    });
    return points.map((p) => this.versPointDivers(p));
  }

  private async decisions(reunionId: string): Promise<DecisionDetail[]> {
    const decisions = await this.prisma.decision.findMany({
      where: { reunionId },
      include: { projet: { select: { code: true, nom: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return decisions.map((d) => this.versDecision(d));
  }

  // ---------------------------------------------------------------------------
  // Outils
  // ---------------------------------------------------------------------------

  private async charger(numero: number): Promise<Reunion> {
    const reunion = await this.prisma.reunion.findUnique({ where: { numero } });
    if (!reunion) throw introuvable(`La réunion n° ${numero} n'existe pas.`);
    return reunion;
  }

  /** RG-25 : une réunion clôturée (ou annulée) n'est plus modifiable. */
  private exigerModifiable(reunion: { numero: number; statut: StatutReunion }): void {
    if (reunion.statut === 'CLOTUREE') {
      throw regleMetier(
        'RG-25',
        `La réunion n° ${reunion.numero} est clôturée : elle n’est plus modifiable.`,
      );
    }
    if (reunion.statut === 'ANNULEE') throw conflit(`La réunion n° ${reunion.numero} est annulée.`);
  }

  /** La saisie de séance demande une réunion en cours. */
  private async chargerEnCours(numero: number): Promise<Reunion> {
    const reunion = await this.charger(numero);
    this.exigerModifiable(reunion);
    if (reunion.statut !== 'EN_COURS') {
      throw conflit(`La réunion n° ${numero} n’est pas encore ouverte.`);
    }
    return reunion;
  }

  private async decisionDeLaReunion(reunionId: string, id: string): Promise<void> {
    const n = await this.prisma.decision.count({ where: { id, reunionId } });
    if (!n) throw introuvable('Cette décision n’existe pas dans cette réunion.');
  }

  private async idProjet(code: string): Promise<string> {
    const projet = await this.prisma.projet.findUnique({
      where: { code: code.toUpperCase() },
      select: { id: true },
    });
    if (!projet) throw introuvable(`Le projet ${code} n'existe pas.`);
    return projet.id;
  }

  private async utilisateursActifs(ids: string[]): Promise<string[]> {
    const uniques = [...new Set(ids)];
    const n = await this.prisma.utilisateur.count({ where: { id: { in: uniques }, actif: true } });
    if (n !== uniques.length) {
      throw entreeInvalide('Un participant est introuvable ou désactivé.', [
        { champ: 'participants', message: 'Choisissez des utilisateurs actifs.' },
      ]);
    }
    return uniques;
  }

  private async traitesParReunion(ids: string[]): Promise<Map<string, number>> {
    const lignes = await this.prisma.pointProjetReunion.groupBy({
      by: ['reunionId'],
      where: { reunionId: { in: ids }, traite: true },
      _count: { _all: true },
    });
    return new Map(lignes.map((l) => [l.reunionId, l._count._all]));
  }

  private versResume(r: ReunionAvecResume, nbTraites: number): ReunionResume {
    return {
      id: r.id,
      numero: r.numero,
      titre: r.titre,
      date: r.date.toISOString(),
      lieu: r.lieu,
      statut: r.statut,
      animateur: r.animateur,
      ouverteAt: r.ouverteAt?.toISOString() ?? null,
      clotureeAt: r.clotureeAt?.toISOString() ?? null,
      nbProjets: r._count.pointsProjets,
      nbTraites,
      nbDecisions: r._count.decisions,
      nbActions: r._count.actions,
    };
  }

  private versDetail(r: ReunionAvecDetail, nbTraites: number): ReunionDetail {
    return {
      ...this.versResume(r, nbTraites),
      ordreDuJour: r.ordreDuJour,
      secretaire: r.secretaire,
      reunionPrecedente: r.reunionPrecedente
        ? { numero: r.reunionPrecedente.numero, date: r.reunionPrecedente.date.toISOString() }
        : null,
      participants: r.participations.map((p) => ({ ...p.utilisateur, presence: p.presence })),
    };
  }

  private versDecision(d: {
    id: string;
    libelle: string;
    description: string | null;
    createdAt: Date;
    projet: { code: string; nom: string } | null;
  }): DecisionDetail {
    return {
      id: d.id,
      libelle: d.libelle,
      description: d.description,
      projet: d.projet,
      createdAt: d.createdAt.toISOString(),
    };
  }

  private versPointDivers(p: { id: string; ordre: number; sujet: string; contenu: string | null }) {
    return { id: p.id, ordre: p.ordre, sujet: p.sujet, contenu: p.contenu };
  }
}
