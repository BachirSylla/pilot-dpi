import { Injectable } from '@nestjs/common';
import {
  type CreerProjet,
  type FiltresProjets,
  normaliserTexte,
  type Page,
  type ProjetDetail,
  type ProjetResume,
  type Role,
  verifierReglesProjet,
} from '@pilot-dpi/contrats';
import { entreeInvalide, introuvable, regleMetier } from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import type { Meteo, Prisma, StatutProjet } from '../../generated/prisma/client.js';
import {
  type ContexteLecture,
  INCLURE_DETAIL,
  INCLURE_RESUME,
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

const enDate = (iso: string | null | undefined): Date | null =>
  iso ? new Date(`${iso}T00:00:00.000Z`) : null;

/** Module propriétaire de `projets`, `projet_responsables`, `jalons`, `risques`. */
@Injectable()
export class ProjetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
  ) {}

  private async contexte(role: Role): Promise<ContexteLecture> {
    // Lecture croisée en lecture seule (table du module réunions)
    const derniere = await this.prisma.reunion.findFirst({
      where: { statut: 'CLOTUREE' },
      orderBy: { clotureeAt: 'desc' },
      select: { clotureeAt: true },
    });
    return { role, derniereCloture: derniere?.clotureeAt ?? null };
  }

  /** Traduction en SQL du calcul des anomalies (anomaliesFiche) pour le filtre « à compléter ». */
  private static readonly A_COMPLETER: Prisma.ProjetWhereInput = {
    OR: [
      { responsables: { none: { principal: true } } },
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

    const [total, projets, contexte] = await Promise.all([
      this.prisma.projet.count({ where }),
      this.prisma.projet.findMany({
        where,
        include: INCLURE_RESUME,
        orderBy: [ordre(sens), { code: 'asc' }],
        skip: (filtres.page - 1) * filtres.taille,
        take: filtres.taille,
      }),
      this.contexte(role),
    ]);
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
    return versProjetDetail(projet, await this.contexte(role));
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
    const premiere = violations[0];
    if (premiere) {
      throw regleMetier(
        premiere.regle,
        premiere.message,
        violations.map(({ champ, message }) => ({ champ, message })),
      );
    }

    const ids = [donnees.responsablePrincipalId, ...donnees.coResponsableIds];
    const actifs = await this.prisma.utilisateur.count({ where: { id: { in: ids }, actif: true } });
    if (actifs !== new Set(ids).size) {
      throw entreeInvalide('Un responsable est introuvable ou désactivé.', [
        { champ: 'responsablePrincipalId', message: 'Choisissez un utilisateur actif.' },
      ]);
    }
    if (
      donnees.clientId &&
      !(await this.prisma.client.count({ where: { id: donnees.clientId } }))
    ) {
      throw entreeInvalide('Client introuvable.', [
        { champ: 'clientId', message: 'Client inconnu.' },
      ]);
    }

    const code = await this.prisma.executerEnTantQue(auteurId, async (tx) => {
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
      return code;
    });
    return this.detail(code, 'COORDINATEUR');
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
