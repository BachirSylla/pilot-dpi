import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type CreerProjet,
  type Desactivation,
  type FiltresProjets,
  type MajFiche,
  type ModifierProjet,
  normaliserTexte,
  type Page,
  type PhotoProjet,
  peutMettreAJourProjet,
  type ProjetDetail,
  type ProjetResume,
  type ResponsabilitesUtilisateur,
  type ResponsablesProjet,
  type Role,
  type ValeursDerniereReunion,
  verifierReglesProjet,
  type ViolationRegle,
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
import type { Meteo, Prisma, StatutProjet } from '../../generated/prisma/client.js';
import { ActionsService } from '../actions/actions.service.js';
import { HistoriqueService } from '../historique/historique.service.js';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service.js';
import { EVENEMENT_PROJET_MIS_A_JOUR, type ProjetMisAJour } from './projets.evenements.js';
import {
  type ContexteLecture,
  INCLURE_DETAIL,
  INCLURE_RESUME,
  estFicheAJour,
  jour,
  versProjetDetail,
  versProjetResume,
} from './projets.mapper.js';

/** Projet issu d'un import : dates et responsables facultatifs (dispense de RG-05). */
export interface ProjetImporte {
  code: string;
  nom: string;
  statut: StatutProjet;
  meteo: Meteo | null;
  avancement: number;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  faitMarquant: string | null;
  budgetPrevu: number | null;
  budgetConsomme: number | null;
  responsables: { utilisateurId: string; principal: boolean }[];
}

const ORDRES: Record<string, (sens: 'asc' | 'desc') => Prisma.ProjetOrderByWithRelationInput> = {
  code: (sens) => ({ code: sens }),
  nom: (sens) => ({ nom: sens }),
  avancement: (sens) => ({ avancement: sens }),
  dateFinPrevue: (sens) => ({ dateFinPrevue: { sort: sens, nulls: 'last' } }),
  meteo: (sens) => ({ meteo: { sort: sens, nulls: 'last' } }),
  derniereMiseAJour: (sens) => ({ derniereMiseAJour: { sort: sens, nulls: 'last' } }),
};

export const enDate = (iso: string | null | undefined): Date | null =>
  iso ? new Date(`${iso}T00:00:00.000Z`) : null;

/** Projet chargé pour une écriture : identifiant et responsables (contrôle de propriété). */
export interface ProjetPourEcriture {
  id: string;
  code: string;
  responsableIds: string[];
}

function leverViolations(violations: ViolationRegle[]): void {
  const premiere = violations[0];
  if (premiere) {
    throw regleMetier(
      premiere.regle,
      premiere.message,
      violations.map(({ champ, message }) => ({ champ, message })),
    );
  }
}

/** Module propriétaire de `projets`, `projet_responsables`, `jalons`, `risques`. */
@Injectable()
export class ProjetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly actions: ActionsService,
    private readonly evenements: EventEmitter2,
    private readonly historique: HistoriqueService,
    private readonly utilisateurs: UtilisateursService,
  ) {}

  /**
   * Contexte de lecture : rôle, dernière réunion clôturée et photos des projets demandés à
   * cette réunion (lecture seule des tables du module réunions, comme v_delta_projets).
   */
  private async contexte(role: Role, projetIds: string[] = []): Promise<ContexteLecture> {
    const derniere = await this.prisma.reunion.findFirst({
      where: { statut: 'CLOTUREE' },
      orderBy: { clotureeAt: 'desc' },
      select: { id: true, clotureeAt: true },
    });
    const photos = new Map<string, PhotoProjet>();
    if (derniere && projetIds.length) {
      const snapshots = await this.prisma.snapshotProjet.findMany({
        where: { reunionId: derniere.id, projetId: { in: projetIds } },
        select: { projetId: true, avancement: true, meteo: true, dateFinPrevue: true },
      });
      for (const s of snapshots) {
        photos.set(s.projetId, {
          avancement: s.avancement,
          meteo: s.meteo,
          dateFinPrevue: jour(s.dateFinPrevue),
        });
      }
    }
    return { role, derniereCloture: derniere?.clotureeAt ?? null, photos };
  }

  /** Traduction en SQL du calcul des anomalies (anomaliesFiche) pour le filtre « à compléter ». */
  private static readonly A_COMPLETER: Prisma.ProjetWhereInput = {
    OR: [
      { responsables: { none: { principal: true } } },
      // RG-15 : principal désactivé sur un projet qui n'est pas terminé
      {
        statut: { not: 'TERMINE' },
        responsables: { some: { principal: true, utilisateur: { actif: false } } },
      },
      { dateDebut: null },
      { dateFinPrevue: null },
      { clientId: null },
      { statut: { in: ['EN_COURS', 'EN_MAINTENANCE'] }, meteo: null },
      { statut: 'EN_COURS', avancement: 100 },
    ],
  };

  async lister(filtres: FiltresProjets, role: Role): Promise<Page<ProjetResume>> {
    const et: Prisma.ProjetWhereInput[] = [];
    if (filtres.recherche) {
      et.push({
        OR: [
          { nom: { contains: filtres.recherche, mode: 'insensitive' } },
          { code: { contains: filtres.recherche, mode: 'insensitive' } },
        ],
      });
    }
    if (filtres.statut?.length) et.push({ statut: { in: filtres.statut } });
    if (filtres.meteo?.length) et.push({ meteo: { in: filtres.meteo } });
    if (filtres.priorite?.length) et.push({ priorite: { in: filtres.priorite } });
    if (filtres.clientId) et.push({ clientId: filtres.clientId });
    if (filtres.responsableId) {
      et.push({ responsables: { some: { utilisateurId: filtres.responsableId } } });
    }
    if (filtres.aCompleter === true) et.push(ProjetsService.A_COMPLETER);
    if (filtres.aCompleter === false) et.push({ NOT: ProjetsService.A_COMPLETER });

    const [champ = 'code', sens = 'asc'] = filtres.tri.split(':') as [string, 'asc' | 'desc'];
    const ordre = ORDRES[champ] ?? ORDRES.code!;
    const where: Prisma.ProjetWhereInput = { AND: et };

    const [total, projets] = await Promise.all([
      this.prisma.projet.count({ where }),
      this.prisma.projet.findMany({
        where,
        include: INCLURE_RESUME,
        orderBy: [ordre(sens), { code: 'asc' }],
        skip: (filtres.page - 1) * filtres.taille,
        take: filtres.taille,
      }),
    ]);
    const contexte = await this.contexte(
      role,
      projets.map((p) => p.id),
    );
    return {
      elements: projets.map((p) => versProjetResume(p, contexte)),
      total,
      page: filtres.page,
      taille: filtres.taille,
    };
  }

  async detail(code: string, role: Role): Promise<ProjetDetail> {
    const projet = await this.prisma.projet.findUnique({
      where: { code: code.toUpperCase() },
      include: INCLURE_DETAIL,
    });
    if (!projet) throw introuvable(`Le projet ${code} n'existe pas.`);
    const [contexte, derniereReunion, reperes] = await Promise.all([
      this.contexte(role, [projet.id]),
      this.valeursDerniereReunion(projet.id),
      this.historique.reperesFiche(projet.id),
    ]);
    return versProjetDetail(projet, contexte, derniereReunion, reperes);
  }

  /** Photo du projet à la dernière réunion clôturée (lecture seule, module réunions). */
  private async valeursDerniereReunion(projetId: string): Promise<ValeursDerniereReunion | null> {
    const snapshot = await this.prisma.snapshotProjet.findFirst({
      where: { projetId, reunion: { statut: 'CLOTUREE' } },
      orderBy: { reunion: { clotureeAt: 'desc' } },
      include: { reunion: { select: { numero: true, date: true } } },
    });
    if (!snapshot) return null;
    return {
      reunionNumero: snapshot.reunion.numero,
      reunionDate: snapshot.reunion.date.toISOString(),
      statut: snapshot.statut,
      meteo: snapshot.meteo,
      avancement: snapshot.avancement,
      dateDebut: jour(snapshot.dateDebut),
      dateFinPrevue: jour(snapshot.dateFinPrevue),
      faitMarquant: snapshot.faitMarquant,
    };
  }

  /** Création par le coordinateur (F1). Règles : RG-01 à RG-08. */
  async creer(auteurId: string, donnees: CreerProjet): Promise<ProjetDetail> {
    if (donnees.coResponsableIds.includes(donnees.responsablePrincipalId)) {
      throw regleMetier(
        'RG-04',
        'Le responsable principal ne peut pas être aussi co-responsable.',
        [
          {
            champ: 'coResponsableIds',
            message: 'Retirez le responsable principal de cette liste.',
          },
        ],
      );
    }
    const violations = verifierReglesProjet({
      statut: donnees.statut,
      meteo: donnees.meteo ?? null,
      avancement: donnees.avancement,
      dateDebut: donnees.dateDebut,
      dateFinPrevue: donnees.dateFinPrevue,
      faitMarquant: donnees.faitMarquant ?? null,
      nbActionsOuvertes: 0,
    });
    leverViolations(violations);

    const ids = [donnees.responsablePrincipalId, ...donnees.coResponsableIds];
    await this.verifierResponsables(ids);
    if (donnees.clientId) await this.verifierClient(donnees.clientId);

    const { code, promus } = await this.prisma.executerEnTantQue(auteurId, async (tx) => {
      const promus = await this.utilisateurs.promouvoirResponsables(tx, ids);
      const [{ code }] = await tx.$queryRaw<
        [{ code: string }]
      >`SELECT prochain_code_projet() AS code`;
      await tx.projet.create({
        data: {
          code,
          nom: donnees.nom,
          description: donnees.description ?? null,
          clientId: donnees.clientId ?? null,
          statut: donnees.statut,
          meteo: donnees.meteo ?? null,
          priorite: donnees.priorite,
          avancement: donnees.avancement,
          dateDebut: enDate(donnees.dateDebut),
          dateFinPrevue: enDate(donnees.dateFinPrevue),
          // RG-08 : un projet créé terminé prend la date du jour comme fin réelle
          dateFinReelle:
            donnees.statut === 'TERMINE' ? enDate(dateDuJour(this.horloge.maintenant())) : null,
          faitMarquant: donnees.faitMarquant ?? null,
          chargeEstimeeJH: donnees.chargeEstimeeJH ?? null,
          budgetPrevu: donnees.budgetPrevu ?? null,
          budgetConsomme: donnees.budgetConsomme ?? null,
          responsables: {
            create: ids.map((utilisateurId, i) => ({ utilisateurId, principal: i === 0 })),
          },
        },
      });
      return { code, promus };
    });
    this.utilisateurs.tracerPromotions(promus, auteurId, `création du projet ${code}`);
    return this.detail(code, 'COORDINATEUR');
  }

  // ---------------------------------------------------------------------------
  // Mise à jour (F2) et informations du coordinateur (F1)
  // ---------------------------------------------------------------------------

  /**
   * Charge un projet pour une écriture et vérifie le droit de l'utilisateur :
   * coordinateur pour tous, responsable pour les siens (docs/04-regles-metier.md §2).
   */
  async pourEcriture(code: string, moi: Pick<UtilisateurRequete, 'id' | 'role'>) {
    const projet = await this.prisma.projet.findUnique({
      where: { code: code.toUpperCase() },
      include: { responsables: { select: { utilisateurId: true } } },
    });
    if (!projet) throw introuvable(`Le projet ${code} n'existe pas.`);
    const responsableIds = projet.responsables.map((r) => r.utilisateurId);
    if (!peutMettreAJourProjet(moi, responsableIds)) {
      throw accesRefuse('Vous ne pouvez mettre à jour que les projets dont vous êtes responsable.');
    }
    return { ...projet, responsableIds };
  }

  /** Service public (module blocages) : projets désignés par leur code, droit vérifié. */
  async projetsPourEcriture(
    codes: readonly string[],
    moi: Pick<UtilisateurRequete, 'id' | 'role'>,
  ): Promise<ProjetPourEcriture[]> {
    const resultat: ProjetPourEcriture[] = [];
    for (const code of new Set(codes.map((c) => c.toUpperCase()))) {
      const p = await this.pourEcriture(code, moi);
      resultat.push({ id: p.id, code: p.code, responsableIds: p.responsableIds });
    }
    return resultat;
  }

  /** Service public (module blocages) : l'utilisateur peut-il mettre à jour l'un de ces projets ? */
  async peutMettreAJourUnDe(
    projetIds: readonly string[],
    moi: Pick<UtilisateurRequete, 'id' | 'role'>,
  ): Promise<boolean> {
    if (moi.role === 'COORDINATEUR') return true;
    if (!projetIds.length) return false;
    const liens = await this.prisma.projetResponsable.count({
      where: { projetId: { in: [...projetIds] }, utilisateurId: moi.id },
    });
    return moi.role === 'RESPONSABLE' && liens > 0;
  }

  /**
   * Mise à jour de la fiche (F2) : règles RG-01 à RG-08 vérifiées, action de RG-07 créée
   * dans la même transaction, fiche validée (`derniereMiseAJour` = maintenant).
   */
  async mettreAJourFiche(
    moi: UtilisateurRequete,
    code: string,
    donnees: MajFiche,
  ): Promise<ProjetDetail> {
    const projet = await this.pourEcriture(code, moi);
    if (donnees.nouvelleAction) await this.actions.verifier(donnees.nouvelleAction);

    const nbActionsOuvertes =
      (await this.actions.nbOuvertesDuProjet(projet.id)) + (donnees.nouvelleAction ? 1 : 0);
    leverViolations(verifierReglesProjet({ ...donnees, nbActionsOuvertes }));

    const maintenant = this.horloge.maintenant();
    const actionCreee = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const actionId = donnees.nouvelleAction
        ? await this.actions.creerPourProjet(tx, projet.id, donnees.nouvelleAction)
        : null;
      await tx.projet.update({
        where: { id: projet.id },
        data: {
          statut: donnees.statut,
          meteo: donnees.meteo,
          avancement: donnees.avancement,
          faitMarquant: donnees.faitMarquant,
          dateDebut: enDate(donnees.dateDebut),
          dateFinPrevue: enDate(donnees.dateFinPrevue),
          dateFinReelle: this.dateFinReelle(donnees.statut, projet.dateFinReelle, maintenant),
          derniereMiseAJour: maintenant,
        },
      });
      return actionId;
    });
    if (actionCreee) this.actions.signalerCreation(actionCreee);
    this.signalerMiseAJour(projet.id, projet.code);
    return this.detail(projet.code, moi.role);
  }

  /** « Rien de nouveau » : la fiche est validée telle quelle, si elle respecte les règles. */
  async validerSansChangement(moi: UtilisateurRequete, code: string): Promise<ProjetDetail> {
    const projet = await this.pourEcriture(code, moi);
    const violations = verifierReglesProjet({
      statut: projet.statut,
      meteo: projet.meteo,
      avancement: projet.avancement,
      dateDebut: jour(projet.dateDebut),
      dateFinPrevue: jour(projet.dateFinPrevue),
      faitMarquant: projet.faitMarquant,
      nbActionsOuvertes: await this.actions.nbOuvertesDuProjet(projet.id),
    });
    if (violations.length) {
      throw regleMetier(
        violations[0]!.regle,
        `La fiche ne peut pas être validée telle quelle : ${violations[0]!.message.charAt(0).toLowerCase()}${violations[0]!.message.slice(1)}`,
        violations.map(({ champ, message }) => ({ champ, message })),
      );
    }
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.projet.update({
        where: { id: projet.id },
        data: { derniereMiseAJour: this.horloge.maintenant() },
      }),
    );
    this.signalerMiseAJour(projet.id, projet.code);
    return this.detail(projet.code, moi.role);
  }

  /** Informations réservées au coordinateur (F1), dont le budget (RG-12). */
  async modifier(
    moi: UtilisateurRequete,
    code: string,
    donnees: ModifierProjet,
  ): Promise<ProjetDetail> {
    const projet = await this.pourEcriture(code, moi);
    if (donnees.clientId) await this.verifierClient(donnees.clientId);
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.projet.update({
        where: { id: projet.id },
        data: {
          nom: donnees.nom,
          description: donnees.description,
          clientId: donnees.clientId,
          priorite: donnees.priorite,
          chargeEstimeeJH: donnees.chargeEstimeeJH,
          budgetPrevu: donnees.budgetPrevu,
          budgetConsomme: donnees.budgetConsomme,
        },
      }),
    );
    this.signalerMiseAJour(projet.id, projet.code);
    return this.detail(projet.code, moi.role);
  }

  /**
   * Responsables d'un projet, fixés par le coordinateur (RG-04). Un membre désigné devient
   * responsable (RG-13) ; les actions ouvertes choisies des personnes retirées passent au
   * responsable principal (RG-14). Le tout dans une seule transaction.
   */
  async definirResponsables(
    moi: UtilisateurRequete,
    code: string,
    donnees: ResponsablesProjet,
  ): Promise<ProjetDetail> {
    const projet = await this.pourEcriture(code, moi);
    const voulus = new Map<string, boolean>([
      [donnees.responsablePrincipalId, true],
      ...donnees.coResponsableIds.map((id) => [id, false] as [string, boolean]),
    ]);
    await this.verifierResponsables([...voulus.keys()]);

    const promus = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const promus = await this.utilisateurs.promouvoirResponsables(tx, [...voulus.keys()]);
      const retires = await this.appliquerResponsables(tx, projet.id, voulus);
      await this.actions.reaffecter(
        tx,
        donnees.actionsATransferer.map((id) => ({
          id,
          responsableId: donnees.responsablePrincipalId,
        })),
        { anciens: retires, projetId: projet.id, champ: 'actionsATransferer' },
      );
      return promus;
    });
    this.utilisateurs.tracerPromotions(promus, moi.id, `responsable du projet ${projet.code}`);
    this.signalerMiseAJour(projet.id, projet.code);
    return this.detail(projet.code, moi.role);
  }

  /**
   * Écrit les responsables voulus (D47 : un changement de rôle principal ↔ co est un
   * retrait puis un ajout, pour que l'historique nomme les personnes). Renvoie les
   * personnes qui ne sont plus responsables du projet.
   */
  private async appliquerResponsables(
    tx: ClientTransaction,
    projetId: string,
    voulus: Map<string, boolean>,
  ): Promise<string[]> {
    const actuels = await tx.projetResponsable.findMany({ where: { projetId } });
    const aRetirer = actuels.filter((r) => voulus.get(r.utilisateurId) !== r.principal);
    const garder = new Set(
      actuels.filter((r) => !aRetirer.includes(r)).map((r) => r.utilisateurId),
    );
    // Le principal sortant d'abord : l'index unique partiel (RG-04) n'en tolère qu'un
    for (const r of aRetirer) {
      await tx.projetResponsable.delete({
        where: { projetId_utilisateurId: { projetId, utilisateurId: r.utilisateurId } },
      });
    }
    for (const [utilisateurId, principal] of voulus) {
      if (!garder.has(utilisateurId)) {
        await tx.projetResponsable.create({ data: { projetId, utilisateurId, principal } });
      }
    }
    return actuels.filter((r) => !voulus.has(r.utilisateurId)).map((r) => r.utilisateurId);
  }

  // ---------------------------------------------------------------------------
  // Désactivation d'un utilisateur (RG-15)
  // ---------------------------------------------------------------------------

  /**
   * Rappel de mise à jour (docs/04-regles-metier.md §5) : pour chaque responsable actif
   * (principal ou co-responsable), ses projets non terminés et l'état de leur fiche.
   */
  async fichesParResponsable(): Promise<
    {
      utilisateur: { id: string; prenom: string };
      projets: { code: string; nom: string; ficheAJour: boolean }[];
    }[]
  > {
    const { derniereCloture } = await this.contexte('COORDINATEUR');
    const liens = await this.prisma.projetResponsable.findMany({
      where: { utilisateur: { actif: true }, projet: { statut: { not: 'TERMINE' } } },
      include: {
        utilisateur: { select: { id: true, prenom: true } },
        projet: { select: { code: true, nom: true, derniereMiseAJour: true } },
      },
      orderBy: { projet: { code: 'asc' } },
    });
    const parPersonne = new Map<
      string,
      {
        utilisateur: { id: string; prenom: string };
        projets: { code: string; nom: string; ficheAJour: boolean }[];
      }
    >();
    for (const l of liens) {
      const entree = parPersonne.get(l.utilisateurId) ?? {
        utilisateur: l.utilisateur,
        projets: [],
      };
      entree.projets.push({
        code: l.projet.code,
        nom: l.projet.nom,
        ficheAJour: estFicheAJour(l.projet.derniereMiseAJour, derniereCloture),
      });
      parPersonne.set(l.utilisateurId, entree);
    }
    return [...parPersonne.values()];
  }

  /** Projets dont l'utilisateur est responsable, et ses actions ouvertes. */
  async responsabilites(utilisateurId: string): Promise<ResponsabilitesUtilisateur> {
    const [liens, actions] = await Promise.all([
      this.prisma.projetResponsable.findMany({
        where: { utilisateurId },
        include: { projet: { select: { code: true, nom: true, statut: true } } },
        orderBy: { projet: { code: 'asc' } },
      }),
      this.actions.ouvertesDe(utilisateurId),
    ]);
    return {
      projets: liens.map((l) => ({ ...l.projet, principal: l.principal })),
      actions: actions.map((a) => ({
        id: a.id,
        libelle: a.libelle,
        echeance: a.echeance,
        projet: a.projet,
      })),
    };
  }

  /**
   * Désactive un utilisateur en réaffectant, dans la même transaction, les projets et les
   * actions choisis par le coordinateur. Un remplaçant prend la place de la personne
   * (principal ou co-responsable) ; un membre remplaçant devient responsable (RG-13).
   * Ce qui n'est pas réaffecté reste au nom de la personne désactivée : un projet en cours
   * dont elle était principal apparaît alors en « responsable à désigner ».
   */
  async desactiverUtilisateur(
    moi: UtilisateurRequete,
    utilisateurId: string,
    donnees: Desactivation,
  ): Promise<void> {
    const remplacants = [...new Set(donnees.projets.map((p) => p.remplacantId))];
    if (remplacants.includes(utilisateurId)) {
      throw entreeInvalide('Une personne ne peut pas se remplacer elle-même.', [
        { champ: 'projets', message: 'Choisissez un autre remplaçant.' },
      ]);
    }
    if (remplacants.length) await this.verifierResponsables(remplacants);

    const promus = await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      const promus = await this.utilisateurs.promouvoirResponsables(tx, remplacants);
      for (const { code, remplacantId } of donnees.projets) {
        const projet = await tx.projet.findUnique({
          where: { code },
          include: { responsables: true },
        });
        const lien = projet?.responsables.find((r) => r.utilisateurId === utilisateurId);
        if (!projet || !lien) {
          throw entreeInvalide(`La personne n’est pas responsable du projet ${code}.`, [
            { champ: 'projets', message: 'Rechargez la page et choisissez à nouveau.' },
          ]);
        }
        const voulus = new Map(
          projet.responsables
            .filter((r) => r.utilisateurId !== utilisateurId && r.utilisateurId !== remplacantId)
            .map((r) => [r.utilisateurId, r.principal] as [string, boolean]),
        );
        // Le remplaçant prend le rôle de la personne ; s'il était déjà principal, il le reste
        const remplacantEtaitPrincipal = projet.responsables.some(
          (r) => r.utilisateurId === remplacantId && r.principal,
        );
        voulus.set(remplacantId, lien.principal || remplacantEtaitPrincipal);
        await this.appliquerResponsables(tx, projet.id, voulus);
      }
      await this.actions.reaffecter(tx, donnees.actions, {
        anciens: [utilisateurId],
        champ: 'actions',
      });
      await this.utilisateurs.desactiverDansTransaction(tx, moi.id, utilisateurId);
      return promus;
    });
    this.utilisateurs.tracerPromotions(promus, moi.id, 'remplacement d’un utilisateur désactivé');
  }

  /** RG-08 : `TERMINE` prend la date du jour si elle est vide ; quitter `TERMINE` l'efface. */
  private dateFinReelle(statut: StatutProjet, actuelle: Date | null, maintenant: Date) {
    if (statut !== 'TERMINE') return null;
    return actuelle ?? enDate(dateDuJour(maintenant));
  }

  private signalerMiseAJour(projetId: string, code: string): void {
    this.evenements.emit(EVENEMENT_PROJET_MIS_A_JOUR, { projetId, code } satisfies ProjetMisAJour);
  }

  /** Responsables : utilisateurs existants et actifs. */
  private async verifierResponsables(ids: string[]): Promise<void> {
    const utilisateurs = await this.prisma.utilisateur.findMany({
      where: { id: { in: ids } },
      select: { id: true, actif: true },
    });
    if (utilisateurs.length !== new Set(ids).size || utilisateurs.some((u) => !u.actif)) {
      throw entreeInvalide('Un responsable est introuvable ou désactivé.', [
        { champ: 'responsablePrincipalId', message: 'Choisissez un utilisateur actif.' },
      ]);
    }
  }

  private async verifierClient(clientId: string): Promise<void> {
    if (!(await this.prisma.client.count({ where: { id: clientId } }))) {
      throw entreeInvalide('Client introuvable.', [
        { champ: 'clientId', message: 'Client inconnu.' },
      ]);
    }
  }

  // ---------------------------------------------------------------------------
  // Service public pour le module import-export
  // ---------------------------------------------------------------------------

  /** Noms normalisés des projets existants (détection des « déjà présents »). */
  async nomsNormalises(): Promise<Set<string>> {
    const projets = await this.prisma.projet.findMany({ select: { nom: true } });
    return new Set(projets.map((p) => normaliserTexte(p.nom)));
  }

  /** Prochain numéro libre de code projet (P001 → 1). */
  async prochainNumeroCode(tx: ClientTransaction = this.prisma): Promise<number> {
    const [ligne] = await tx.$queryRaw<[{ max: number | null }]>`
      SELECT MAX(substring(code FROM '^P(\\d+)$')::int) AS max FROM projets`;
    return (ligne.max ?? 0) + 1;
  }

  /** Écrit les projets importés dans la transaction de l'import, puis recale la séquence (RG-11). */
  async creerDepuisImport(tx: ClientTransaction, projets: ProjetImporte[]): Promise<void> {
    const aujourdHui = enDate(dateDuJour(this.horloge.maintenant()));
    // RG-13 : un membre rapproché d'un nom de responsable devient responsable
    const promus = await this.utilisateurs.promouvoirResponsables(
      tx,
      projets.flatMap((p) => p.responsables.map((r) => r.utilisateurId)),
    );
    this.utilisateurs.tracerPromotions(promus, null, 'import Excel');
    for (const p of projets) {
      await tx.projet.create({
        data: {
          code: p.code,
          nom: p.nom,
          statut: p.statut,
          meteo: p.meteo,
          avancement: p.avancement,
          dateDebut: enDate(p.dateDebut),
          dateFinPrevue: enDate(p.dateFinPrevue),
          dateFinReelle: p.statut === 'TERMINE' ? aujourdHui : null,
          faitMarquant: p.faitMarquant,
          budgetPrevu: p.budgetPrevu,
          budgetConsomme: p.budgetConsomme,
          responsables: { create: p.responsables },
        },
      });
    }
    await tx.$queryRaw`SELECT recaler_code_projet()`;
  }
}
