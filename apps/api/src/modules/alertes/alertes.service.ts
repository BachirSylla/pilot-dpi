import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type AlerteResume,
  type BilanCalculAlertes,
  type FiltresAlertes,
  FiltresAlertesSchema,
  type ListeAlertes,
  nomComplet,
  STATUTS_ACTION_OUVERTE,
} from '@pilot-dpi/contrats';
import { conflit, introuvable } from '../../commun/erreurs/erreurs.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import {
  EVENEMENT_ACTION_CREEE,
  EVENEMENT_ACTION_STATUT_CHANGE,
} from '../actions/actions.evenements.js';
import { ParametresService } from '../parametres/parametres.service.js';
import { EVENEMENT_PROJET_MIS_A_JOUR } from '../projets/projets.evenements.js';
import { estFicheAJour, jour } from '../projets/projets.mapper.js';
import {
  EVENEMENT_REUNION_CLOTUREE,
  EVENEMENT_REUNION_PLANIFIEE,
} from '../reunions/reunions.evenements.js';
import { type AlerteCalculee, calculerAlertes, type DonneesAlertes } from './alertes.calcul.js';

const INCLURE = {
  projet: { select: { code: true, nom: true, meteo: true } },
  action: {
    select: {
      id: true,
      libelle: true,
      echeance: true,
      responsable: { select: { prenom: true, nom: true } },
    },
  },
  ignoreePar: { select: { prenom: true, nom: true } },
} satisfies Prisma.AlerteInclude;

type AlerteAvecContexte = Prisma.AlerteGetPayload<{ include: typeof INCLURE }>;

function versResume(a: AlerteAvecContexte): AlerteResume {
  return {
    id: a.id,
    type: a.type,
    niveau: a.niveau,
    statut: a.statut,
    message: a.message,
    detecteeAt: a.detecteeAt.toISOString(),
    critiqueAt: a.critiqueAt?.toISOString() ?? null,
    resolueAt: a.resolueAt?.toISOString() ?? null,
    projet: a.projet,
    action: a.action
      ? {
          id: a.action.id,
          libelle: a.action.libelle,
          responsable: nomComplet(a.action.responsable),
          echeance: jour(a.action.echeance)!,
        }
      : null,
    motif: a.motif,
    ignoreeAt: a.ignoreeAt?.toISOString() ?? null,
    ignoreePar: a.ignoreePar ? nomComplet(a.ignoreePar) : null,
  };
}

/** Gravité d'abord, puis la plus ancienne. */
const parGravite = (a: AlerteResume, b: AlerteResume) =>
  Number(b.niveau === 'CRITIQUE') - Number(a.niveau === 'CRITIQUE') ||
  a.detecteeAt.localeCompare(b.detecteeAt);

/**
 * Module propriétaire de la table `alertes` (docs/04-regles-metier.md §4). Le calcul est
 * complet à chaque passage (quelques dizaines de projets) : toutes les heures, et une
 * seconde après chaque événement qui peut changer une condition. Les passages sont mis en
 * file : jamais deux synchronisations en même temps.
 */
@Injectable()
export class AlertesService implements OnModuleDestroy {
  private readonly journal = new Logger(AlertesService.name);
  private file: Promise<unknown> = Promise.resolve();
  private minuteur?: NodeJS.Timeout;

  constructor(
    @Inject(CONFIGURATION) private readonly config: Configuration,
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly parametres: ParametresService,
  ) {}

  onModuleDestroy(): void {
    clearTimeout(this.minuteur);
  }

  /** Recalcule et synchronise toutes les alertes. Passages sérialisés. */
  recalculer(): Promise<BilanCalculAlertes> {
    const passage = this.file.then(() => this.synchroniser());
    this.file = passage.catch(() => undefined);
    return passage;
  }

  // ---------------------------------------------------------------------------
  // Recalcul après un changement (sauf en test : les tests appellent recalculer())
  // ---------------------------------------------------------------------------

  @OnEvent(EVENEMENT_PROJET_MIS_A_JOUR)
  @OnEvent(EVENEMENT_ACTION_CREEE)
  @OnEvent(EVENEMENT_ACTION_STATUT_CHANGE)
  @OnEvent(EVENEMENT_REUNION_PLANIFIEE)
  @OnEvent(EVENEMENT_REUNION_CLOTUREE)
  aLaSuiteDunChangement(): void {
    if (this.config.NODE_ENV === 'test') return;
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => {
      this.recalculer().catch((erreur: unknown) =>
        this.journal.error(`Recalcul des alertes : ${String(erreur)}`),
      );
    }, 1000);
  }

  // ---------------------------------------------------------------------------
  // Calcul
  // ---------------------------------------------------------------------------

  private async lireDonnees(aujourdhui: string): Promise<DonneesAlertes> {
    const [derniere, projets, jalons, actions, reunions] = await Promise.all([
      this.prisma.reunion.findFirst({
        where: { statut: 'CLOTUREE' },
        orderBy: { clotureeAt: 'desc' },
        select: { clotureeAt: true },
      }),
      this.prisma.projet.findMany({
        select: {
          id: true,
          code: true,
          statut: true,
          meteo: true,
          avancement: true,
          dateFinPrevue: true,
          derniereMiseAJour: true,
          _count: {
            select: { actions: { where: { statut: { in: [...STATUTS_ACTION_OUVERTE] } } } },
          },
          snapshots: {
            select: { avancement: true, capturedAt: true },
            orderBy: { capturedAt: 'desc' },
          },
        },
      }),
      this.prisma.jalon.findMany({
        where: { statut: { in: ['A_VENIR', 'EN_COURS'] } },
        select: { id: true, projetId: true, libelle: true, dateFinPrevue: true, statut: true },
      }),
      this.prisma.action.findMany({
        where: { statut: { in: [...STATUTS_ACTION_OUVERTE] } },
        select: { id: true, projetId: true, statut: true, echeance: true },
      }),
      this.prisma.reunion.findMany({
        where: { statut: 'PLANIFIEE', date: { gte: new Date(`${aujourdhui}T00:00:00Z`) } },
        select: { id: true, numero: true, date: true },
      }),
    ]);
    const derniereCloture = derniere?.clotureeAt ?? null;
    return {
      projets: projets.map((p) => ({
        id: p.id,
        code: p.code,
        statut: p.statut,
        meteo: p.meteo,
        avancement: p.avancement,
        dateFinPrevue: jour(p.dateFinPrevue),
        ficheAJour: estFicheAJour(p.derniereMiseAJour, derniereCloture),
        nbActionsOuvertes: p._count.actions,
        snapshots: p.snapshots.map((s) => ({
          avancement: s.avancement,
          jour: dateDuJour(s.capturedAt, this.config.FUSEAU_HORAIRE),
        })),
      })),
      jalons: jalons.map((j) => ({ ...j, dateFinPrevue: jour(j.dateFinPrevue)! })),
      actions: actions.map((a) => ({ ...a, echeance: jour(a.echeance)! })),
      reunions: reunions.map((r) => ({
        id: r.id,
        numero: r.numero,
        jour: dateDuJour(r.date, this.config.FUSEAU_HORAIRE),
      })),
    };
  }

  private async synchroniser(): Promise<BilanCalculAlertes> {
    const maintenant = this.horloge.maintenant();
    const aujourdhui = dateDuJour(maintenant, this.config.FUSEAU_HORAIRE);
    const [donnees, seuils] = await Promise.all([
      this.lireDonnees(aujourdhui),
      (async () => ({
        rappelJoursAvantReunion: await this.parametres.lireEntier('RAPPEL_JOURS_AVANT_REUNION'),
        stagnationReunions: await this.parametres.lireEntier('SEUIL_STAGNATION_REUNIONS'),
        blocageFinPourcent: await this.parametres.lireEntier('SEUIL_BLOCAGE_FIN_POURCENT'),
        blocageFinJours: await this.parametres.lireEntier('SEUIL_BLOCAGE_FIN_JOURS'),
      }))(),
    ]);
    const attendues = new Map<string, AlerteCalculee>(
      calculerAlertes(donnees, seuils, aujourdhui).map((a) => [a.cle, a]),
    );

    return this.prisma.executerEnTantQue(null, async (tx) => {
      // Alertes en cours : actives, ou ignorées dont la condition n'a pas encore disparu
      const enCours = await tx.alerte.findMany({
        where: { OR: [{ statut: 'ACTIVE' }, { statut: 'IGNOREE', resolueAt: null }] },
      });
      const bilan: BilanCalculAlertes = { creees: 0, resolues: 0, modifiees: 0, actives: 0 };
      const vues = new Set<string>();

      for (const a of enCours) {
        const attendue = attendues.get(a.cle);
        vues.add(a.cle);
        if (!attendue) {
          // La condition a disparu : résolue (une alerte ignorée garde son statut)
          await tx.alerte.update({
            where: { id: a.id },
            data:
              a.statut === 'ACTIVE'
                ? { statut: 'RESOLUE', resolueAt: maintenant }
                : { resolueAt: maintenant },
          });
          bilan.resolues++;
          continue;
        }
        if (a.statut !== 'ACTIVE') continue;
        bilan.actives++;
        if (a.niveau !== attendue.niveau || a.message !== attendue.message) {
          await tx.alerte.update({
            where: { id: a.id },
            data: {
              niveau: attendue.niveau,
              message: attendue.message,
              // Aggravation : elle entre dans le récapitulatif du lendemain
              critiqueAt: attendue.niveau === 'CRITIQUE' ? (a.critiqueAt ?? maintenant) : null,
            },
          });
          bilan.modifiees++;
        }
      }

      const nouvelles = [...attendues.values()].filter((a) => !vues.has(a.cle));
      if (nouvelles.length) {
        await tx.alerte.createMany({
          data: nouvelles.map((a) => ({
            ...a,
            detecteeAt: maintenant,
            critiqueAt: a.niveau === 'CRITIQUE' ? maintenant : null,
          })),
        });
      }
      bilan.creees = nouvelles.length;
      bilan.actives += nouvelles.length;
      return bilan;
    });
  }

  // ---------------------------------------------------------------------------
  // Lecture et « ignorer »
  // ---------------------------------------------------------------------------

  async lister(entree: FiltresAlertes = {}): Promise<ListeAlertes> {
    const filtres = FiltresAlertesSchema.parse(entree);
    const where: Prisma.AlerteWhereInput = {
      statut: filtres.statut,
      ...(filtres.niveau ? { niveau: filtres.niveau } : {}),
      ...(filtres.type ? { type: filtres.type } : {}),
      ...(filtres.projet ? { projet: { code: filtres.projet } } : {}),
      // Une alerte ignorée dont la condition a disparu n'a plus d'intérêt
      ...(filtres.statut === 'IGNOREE' ? { resolueAt: null } : {}),
    };
    const [actives, critiques, ignorees, lignes] = await Promise.all([
      this.prisma.alerte.count({ where: { statut: 'ACTIVE' } }),
      this.prisma.alerte.count({ where: { statut: 'ACTIVE', niveau: 'CRITIQUE' } }),
      this.prisma.alerte.count({ where: { statut: 'IGNOREE', resolueAt: null } }),
      this.prisma.alerte.findMany({
        where,
        include: INCLURE,
        orderBy: filtres.statut === 'RESOLUE' ? { resolueAt: 'desc' } : { detecteeAt: 'asc' },
        take: 300,
      }),
    ]);
    const alertes = lignes.map(versResume);
    if (filtres.statut !== 'RESOLUE') alertes.sort(parGravite);
    return { compteurs: { actives, critiques, ignorees }, alertes };
  }

  /** « Ignorer avec motif » (coordinateur) : l'alerte ne revient pas tant que sa condition dure. */
  async ignorer(auteurId: string, id: string, motif: string): Promise<AlerteResume> {
    const alerte = await this.prisma.alerte.findUnique({ where: { id } });
    if (!alerte) throw introuvable('Cette alerte n’existe pas.');
    if (alerte.statut !== 'ACTIVE') throw conflit('Seule une alerte active peut être ignorée.');
    const ignoree = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.alerte.update({
        where: { id },
        data: {
          statut: 'IGNOREE',
          motif,
          ignoreeAt: this.horloge.maintenant(),
          ignoreeParId: auteurId,
        },
        include: INCLURE,
      }),
    );
    return versResume(ignoree);
  }

  /** Alertes actives passées au niveau CRITIQUE depuis `depuis` (récapitulatif quotidien). */
  async critiquesDepuis(depuis: Date): Promise<AlerteResume[]> {
    const lignes = await this.prisma.alerte.findMany({
      where: { statut: 'ACTIVE', niveau: 'CRITIQUE', critiqueAt: { gt: depuis } },
      include: INCLURE,
      orderBy: { critiqueAt: 'asc' },
    });
    return lignes.map(versResume);
  }

  /** Alertes actives, pour le tableau de bord. */
  async actives(): Promise<AlerteResume[]> {
    return (await this.lister({ statut: 'ACTIVE' })).alertes;
  }
}
