import {
  anomaliesFiche,
  type ProjetDetail,
  type ProjetResume,
  type Role,
} from '@pilot-dpi/contrats';
import type { Prisma } from '../../generated/prisma/client.js';

export const INCLURE_RESUME = {
  client: { select: { id: true, nom: true, sigle: true } },
  responsables: {
    include: { utilisateur: { select: { id: true, prenom: true, nom: true } } },
  },
} satisfies Prisma.ProjetInclude;

export const INCLURE_DETAIL = {
  ...INCLURE_RESUME,
  jalons: { orderBy: [{ ordre: 'asc' }, { dateFinPrevue: 'asc' }] },
  risques: { where: { statut: 'OUVERT' }, orderBy: { dateIdentification: 'desc' } },
  blocages: { where: { blocage: { statut: 'OUVERT' } }, include: { blocage: true } },
  actions: {
    where: { statut: { in: ['A_FAIRE', 'EN_COURS'] } },
    orderBy: { echeance: 'asc' },
    include: { responsable: { select: { prenom: true, nom: true } } },
  },
} satisfies Prisma.ProjetInclude;

type ProjetAvecResume = Prisma.ProjetGetPayload<{ include: typeof INCLURE_RESUME }>;
type ProjetAvecDetail = Prisma.ProjetGetPayload<{ include: typeof INCLURE_DETAIL }>;

export interface ContexteLecture {
  role: Role;
  /** Clôture de la dernière réunion clôturée, pour « fiche à jour » */
  derniereCloture: Date | null;
}

const jour = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);
const nombre = (d: Prisma.Decimal | null): number | null => (d === null ? null : d.toNumber());

/** Fiche à jour pour la prochaine réunion (docs/04-regles-metier.md §1). */
export function estFicheAJour(
  derniereMiseAJour: Date | null,
  derniereCloture: Date | null,
): boolean {
  if (!derniereMiseAJour) return false;
  return !derniereCloture || derniereMiseAJour > derniereCloture;
}

/**
 * Entité Prisma → contrat. RG-12 : le budget n'est présent que pour le coordinateur ;
 * pour les autres rôles, les clés sont absentes de la réponse.
 */
export function versProjetResume(p: ProjetAvecResume, contexte: ContexteLecture): ProjetResume {
  const responsables = [...p.responsables]
    .sort((a, b) => Number(b.principal) - Number(a.principal))
    .map((r) => ({
      id: r.utilisateur.id,
      prenom: r.utilisateur.prenom,
      nom: r.utilisateur.nom,
      principal: r.principal,
    }));
  const resume: ProjetResume = {
    id: p.id,
    code: p.code,
    nom: p.nom,
    client: p.client,
    statut: p.statut,
    meteo: p.meteo,
    priorite: p.priorite,
    avancement: p.avancement,
    dateDebut: jour(p.dateDebut),
    dateFinPrevue: jour(p.dateFinPrevue),
    derniereMiseAJour: p.derniereMiseAJour?.toISOString() ?? null,
    responsables,
    ficheAJour: estFicheAJour(p.derniereMiseAJour, contexte.derniereCloture),
    anomalies: anomaliesFiche({
      statut: p.statut,
      meteo: p.meteo,
      avancement: p.avancement,
      dateDebut: jour(p.dateDebut),
      dateFinPrevue: jour(p.dateFinPrevue),
      clientId: p.clientId,
      aUnResponsablePrincipal: responsables.some((r) => r.principal),
    }),
  };
  if (contexte.role === 'COORDINATEUR') {
    resume.budgetPrevu = nombre(p.budgetPrevu);
    resume.budgetConsomme = nombre(p.budgetConsomme);
  }
  return resume;
}

export function versProjetDetail(p: ProjetAvecDetail, contexte: ContexteLecture): ProjetDetail {
  return {
    ...versProjetResume(p, contexte),
    description: p.description,
    dateFinReelle: jour(p.dateFinReelle),
    chargeEstimeeJH: nombre(p.chargeEstimeeJH),
    faitMarquant: p.faitMarquant,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    jalons: p.jalons.map((j) => ({
      id: j.id,
      libelle: j.libelle,
      statut: j.statut,
      dateFinPrevue: jour(j.dateFinPrevue) ?? '',
      dateFinReelle: jour(j.dateFinReelle),
    })),
    risquesOuverts: p.risques.map((r) => ({ id: r.id, libelle: r.libelle, niveau: r.niveau })),
    blocagesOuverts: p.blocages.map(({ blocage: b }) => ({
      id: b.id,
      libelle: b.libelle,
      categorie: b.categorie,
      transverse: b.transverse,
    })),
    actionsOuvertes: p.actions.map((a) => ({
      id: a.id,
      libelle: a.libelle,
      statut: a.statut,
      echeance: jour(a.echeance) ?? '',
      responsable: `${a.responsable.prenom} ${a.responsable.nom.toUpperCase()}`,
    })),
  };
}
