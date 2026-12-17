import {
  anomaliesFiche,
  type BlocageDetail,
  type JalonDetail,
  type PhotoProjet,
  type ProjetDetail,
  type ProjetResume,
  type RisqueDetail,
  type Role,
  type ValeursDerniereReunion,
} from '@pilot-dpi/contrats';
import type { Blocage, Jalon, Prisma, Risque } from '../../generated/prisma/client.js';

export const INCLURE_RESUME = {
  client: { select: { id: true, nom: true, sigle: true } },
  responsables: {
    include: { utilisateur: { select: { id: true, prenom: true, nom: true, actif: true } } },
  },
} satisfies Prisma.ProjetInclude;

/** Blocage avec les projets qu'il touche (lecture). */
export const INCLURE_BLOCAGE = {
  projets: {
    include: { projet: { select: { code: true, nom: true } } },
    orderBy: { projet: { code: 'asc' } },
  },
} satisfies Prisma.BlocageInclude;

export const INCLURE_DETAIL = {
  ...INCLURE_RESUME,
  jalons: { orderBy: [{ ordre: 'asc' }, { dateFinPrevue: 'asc' }] },
  // OUVERT avant CLOS (ordre de l'énumération)
  risques: { orderBy: [{ statut: 'asc' }, { dateIdentification: 'desc' }] },
  // Lectures croisées en lecture seule (modules blocages et actions)
  blocages: {
    where: { blocage: { statut: 'OUVERT' } },
    include: { blocage: { include: INCLURE_BLOCAGE } },
  },
  actions: {
    where: { statut: { in: ['A_FAIRE', 'EN_COURS'] } },
    orderBy: { echeance: 'asc' },
    include: { responsable: { select: { id: true, prenom: true, nom: true } } },
  },
} satisfies Prisma.ProjetInclude;

type ProjetAvecResume = Prisma.ProjetGetPayload<{ include: typeof INCLURE_RESUME }>;
type ProjetAvecDetail = Prisma.ProjetGetPayload<{ include: typeof INCLURE_DETAIL }>;
type BlocageAvecProjets = Blocage & Prisma.BlocageGetPayload<{ include: typeof INCLURE_BLOCAGE }>;

export interface ContexteLecture {
  role: Role;
  /** Clôture de la dernière réunion clôturée, pour « fiche à jour » */
  derniereCloture: Date | null;
  /** Photos des projets à cette réunion (par id de projet), pour le mouvement */
  photos?: Map<string, PhotoProjet>;
}

export const jour = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);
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
      actif: r.utilisateur.actif,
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
    faitMarquant: p.faitMarquant,
    derniereMiseAJour: p.derniereMiseAJour?.toISOString() ?? null,
    responsables,
    ficheAJour: estFicheAJour(p.derniereMiseAJour, contexte.derniereCloture),
    depuisDerniereReunion: contexte.photos?.get(p.id) ?? null,
    nouveau: !!contexte.photos && contexte.derniereCloture !== null && !contexte.photos.has(p.id),
    anomalies: anomaliesFiche({
      statut: p.statut,
      meteo: p.meteo,
      avancement: p.avancement,
      dateDebut: jour(p.dateDebut),
      dateFinPrevue: jour(p.dateFinPrevue),
      clientId: p.clientId,
      aUnResponsablePrincipal: responsables.some((r) => r.principal),
      principalActif: responsables.some((r) => r.principal && r.actif),
    }),
  };
  if (contexte.role === 'COORDINATEUR') {
    resume.budgetPrevu = nombre(p.budgetPrevu);
    resume.budgetConsomme = nombre(p.budgetConsomme);
  }
  return resume;
}

export function versJalonDetail(j: Jalon): JalonDetail {
  return {
    id: j.id,
    libelle: j.libelle,
    ordre: j.ordre,
    statut: j.statut,
    dateDebut: jour(j.dateDebut),
    dateFinPrevue: jour(j.dateFinPrevue) ?? '',
    dateFinReelle: jour(j.dateFinReelle),
  };
}

export function versRisqueDetail(r: Risque): RisqueDetail {
  return {
    id: r.id,
    libelle: r.libelle,
    description: r.description,
    niveau: r.niveau,
    statut: r.statut,
    planTraitement: r.planTraitement,
    dateIdentification: r.dateIdentification.toISOString(),
    dateCloture: r.dateCloture?.toISOString() ?? null,
  };
}

export function versBlocageDetail(b: BlocageAvecProjets): BlocageDetail {
  return {
    id: b.id,
    libelle: b.libelle,
    description: b.description,
    categorie: b.categorie,
    transverse: b.transverse,
    statut: b.statut,
    dateOuverture: b.dateOuverture.toISOString(),
    dateResolution: b.dateResolution?.toISOString() ?? null,
    projets: b.projets.map(({ projet }) => ({ code: projet.code, nom: projet.nom })),
  };
}

export function versProjetDetail(
  p: ProjetAvecDetail,
  contexte: ContexteLecture,
  derniereReunion: ValeursDerniereReunion | null,
  reperes: Pick<ProjetDetail, 'meteoDepuis' | 'derniereMiseAJourPar'> = {
    meteoDepuis: null,
    derniereMiseAJourPar: null,
  },
): ProjetDetail {
  return {
    ...versProjetResume(p, contexte),
    ...reperes,
    description: p.description,
    dateFinReelle: jour(p.dateFinReelle),
    chargeEstimeeJH: nombre(p.chargeEstimeeJH),
    faitMarquant: p.faitMarquant,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    jalons: p.jalons.map(versJalonDetail),
    risques: p.risques.map(versRisqueDetail),
    blocagesOuverts: p.blocages.map(({ blocage }) => versBlocageDetail(blocage)),
    actionsOuvertes: p.actions.map((a) => ({
      id: a.id,
      libelle: a.libelle,
      statut: a.statut,
      echeance: jour(a.echeance) ?? '',
      responsable: a.responsable,
    })),
    derniereReunion,
  };
}
