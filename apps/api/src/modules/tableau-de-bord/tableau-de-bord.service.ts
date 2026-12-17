import { Inject, Injectable } from '@nestjs/common';
import {
  type ChargePersonne,
  type Meteo,
  type PointTendance,
  type RepartitionMeteo,
  STATUTS_ACTION_OUVERTE,
  STATUTS_PROJET_ACTIF,
  type StatutProjet,
  type TableauDeBord,
} from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import { AlertesService } from '../alertes/alertes.service.js';
import { composerARegarder } from './a-regarder.js';
import { estFicheAJour, jour } from '../projets/projets.mapper.js';

const estActif = (statut: StatutProjet) =>
  (STATUTS_PROJET_ACTIF as readonly StatutProjet[]).includes(statut);

const repartition = (meteos: (Meteo | null)[]): RepartitionMeteo => {
  const r: RepartitionMeteo = { VERT: 0, ORANGE: 0, ROUGE: 0, SANS: 0 };
  for (const m of meteos) r[m ?? 'SANS']++;
  return r;
};

const moyenne = (valeurs: number[]) =>
  valeurs.length ? Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length) : 0;

/**
 * Tableau de bord (F6, docs/02-ecrans-et-parcours.md §2) : agrégats en lecture seule,
 * lus directement dans les tables des autres modules (lecture croisée permise,
 * docs/05-architecture.md). Les alertes viennent du module alertes.
 */
@Injectable()
export class TableauDeBordService {
  constructor(
    @Inject(CONFIGURATION) private readonly config: Configuration,
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly alertes: AlertesService,
  ) {}

  async lire(moi: Pick<UtilisateurRequete, 'id' | 'role'>): Promise<TableauDeBord> {
    const aujourdhui = dateDuJour(this.horloge.maintenant(), this.config.FUSEAU_HORAIRE);
    const [projets, actions, cloturees, prochaine, alertes] = await Promise.all([
      this.prisma.projet.findMany({
        select: {
          id: true,
          code: true,
          nom: true,
          statut: true,
          meteo: true,
          avancement: true,
          dateFinPrevue: true,
          createdAt: true,
          derniereMiseAJour: true,
          budgetPrevu: true,
          budgetConsomme: true,
          responsables: {
            select: {
              principal: true,
              utilisateur: { select: { id: true, prenom: true, nom: true, actif: true } },
            },
          },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.action.findMany({
        where: { statut: { in: [...STATUTS_ACTION_OUVERTE] } },
        select: {
          echeance: true,
          responsable: { select: { id: true, prenom: true, nom: true, actif: true } },
        },
      }),
      this.prisma.reunion.findMany({
        where: { statut: 'CLOTUREE' },
        orderBy: { date: 'desc' },
        take: 6,
        select: {
          numero: true,
          date: true,
          clotureeAt: true,
          snapshots: { select: { projetId: true, statut: true, meteo: true, avancement: true } },
        },
      }),
      // Réunion en cours d'abord, sinon la prochaine planifiée
      this.prisma.reunion
        .findFirst({
          where: { statut: 'EN_COURS' },
          select: { numero: true, date: true, lieu: true },
        })
        .then(
          (enCours) =>
            enCours ??
            this.prisma.reunion.findFirst({
              where: { statut: 'PLANIFIEE' },
              orderBy: { date: 'asc' },
              select: { numero: true, date: true, lieu: true },
            }),
        ),
      this.alertes.actives(),
    ]);

    const derniere = cloturees[0] ?? null;
    const derniereCloture = derniere?.clotureeAt ?? null;
    const photo = new Map(derniere?.snapshots.map((s) => [s.projetId, s]) ?? []);
    const actifs = projets.filter((p) => estActif(p.statut));
    const nonTermines = projets.filter((p) => p.statut !== 'TERMINE');
    const ficheAJour = (p: (typeof projets)[number]) =>
      estFicheAJour(p.derniereMiseAJour, derniereCloture);
    const enRetard = (a: (typeof actions)[number]) => jour(a.echeance)! < aujourdhui;

    // Prochaine réunion : fiches attendues et retardataires
    let prochaineReunion: TableauDeBord['prochaineReunion'] = null;
    if (prochaine) {
      const retard = new Map<string, { id: string; prenom: string; nom: string; fiches: number }>();
      for (const p of nonTermines.filter((p) => !ficheAJour(p))) {
        for (const r of p.responsables.filter((r) => r.utilisateur.actif)) {
          const u = r.utilisateur;
          const e = retard.get(u.id) ?? { id: u.id, prenom: u.prenom, nom: u.nom, fiches: 0 };
          e.fiches++;
          retard.set(u.id, e);
        }
      }
      prochaineReunion = {
        numero: prochaine.numero,
        date: prochaine.date.toISOString(),
        lieu: prochaine.lieu,
        fichesAJour: nonTermines.filter(ficheAJour).length,
        fichesAttendues: nonTermines.length,
        retardataires: [...retard.values()].sort(
          (a, b) => b.fiches - a.fiches || a.nom.localeCompare(b.nom),
        ),
      };
    }

    // Charge par personne
    const charge = new Map<string, ChargePersonne>();
    const personne = (u: { id: string; prenom: string; nom: string }) => {
      const e = charge.get(u.id) ?? {
        id: u.id,
        prenom: u.prenom,
        nom: u.nom,
        projets: 0,
        actionsOuvertes: 0,
        actionsEnRetard: 0,
      };
      charge.set(u.id, e);
      return e;
    };
    for (const p of nonTermines) {
      for (const r of p.responsables.filter((r) => r.utilisateur.actif))
        personne(r.utilisateur).projets++;
    }
    for (const a of actions.filter((a) => a.responsable.actif)) {
      const e = personne(a.responsable);
      e.actionsOuvertes++;
      if (enRetard(a)) e.actionsEnRetard++;
    }

    // Tendance : les 6 dernières réunions clôturées, puis aujourd'hui
    const tendance: PointTendance[] = [...cloturees].reverse().map((r) => {
      const photos = r.snapshots.filter((s) => estActif(s.statut));
      return {
        numero: r.numero,
        date: r.date.toISOString(),
        avancementMoyen: moyenne(photos.map((s) => s.avancement)),
        meteo: repartition(photos.map((s) => s.meteo)),
      };
    });
    const avancementMoyen = moyenne(actifs.map((p) => p.avancement));
    tendance.push({
      numero: null,
      date: `${aujourdhui}T12:00:00.000Z`,
      avancementMoyen,
      meteo: repartition(actifs.map((p) => p.meteo)),
    });

    const mesProjets = nonTermines.filter((p) =>
      p.responsables.some((r) => r.utilisateur.id === moi.id),
    );
    const mesActions = actions.filter((a) => a.responsable.id === moi.id);

    return {
      projets: {
        total: projets.length,
        actifs: actifs.length,
        // Même règle que le badge « Nouveau » de la liste : absent de la photo de la dernière clôture
        nouveaux: derniereCloture ? projets.filter((p) => !photo.has(p.id)).length : 0,
        meteo: repartition(actifs.map((p) => p.meteo)),
        avancementMoyen,
      },
      derniereReunion: derniere
        ? { numero: derniere.numero, date: derniere.date.toISOString() }
        : null,
      prochaineReunion,
      alertes: {
        actives: alertes.length,
        critiques: alertes.filter((a) => a.niveau === 'CRITIQUE').length,
      },
      actions: { ouvertes: actions.length, enRetard: actions.filter(enRetard).length },
      aRegarder: composerARegarder(moi.role, aujourdhui, actifs, photo, alertes),
      charge: [...charge.values()].sort(
        (a, b) =>
          b.projets - a.projets ||
          b.actionsOuvertes - a.actionsOuvertes ||
          a.nom.localeCompare(b.nom),
      ),
      tendance,
      ...(moi.role === 'COORDINATEUR'
        ? {
            budget: {
              prevu: actifs.reduce((s, p) => s + Number(p.budgetPrevu ?? 0), 0),
              consomme: actifs.reduce((s, p) => s + Number(p.budgetConsomme ?? 0), 0),
            },
          }
        : {}),
      moi: {
        projets: mesProjets.map((p) => ({
          code: p.code,
          nom: p.nom,
          meteo: p.meteo,
          avancement: p.avancement,
          ficheAJour: ficheAJour(p),
        })),
        actionsOuvertes: mesActions.length,
        actionsEnRetard: mesActions.filter(enRetard).length,
      },
    };
  }
}
