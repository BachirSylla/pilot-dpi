import {
  type ActionDetail,
  type ContenuCompteRendu,
  type LigneActionCR,
  type ProjetCR,
  type ReunionResume,
  type SeanceReunion,
  type StatutProjet,
  STATUTS_ACTION_OUVERTE,
  STATUTS_PROJET,
  nomComplet,
} from '@pilot-dpi/contrats';

/**
 * Construction du contenu d'un compte rendu à partir de la séance clôturée (F4). Fonction
 * pure, testée sans base : l'ordre des sections suit les critères d'acceptation de F4.
 */
export interface DonneesCompteRendu {
  seance: SeanceReunion;
  /** Actions décidées à la réunion précédente, quel que soit leur statut */
  actionsReunionPrecedente: ActionDetail[];
  /** Réunion planifiée suivante, s'il y en a une */
  prochaine: ReunionResume | null;
}

export function ligneAction(a: ActionDetail): LigneActionCR {
  return {
    libelle: a.libelle,
    responsable: nomComplet(a.responsable),
    echeance: a.echeance,
    projet: a.projet?.code ?? null,
    statut: a.statut,
  };
}

const parEcheance = (a: LigneActionCR, b: LigneActionCR) => a.echeance.localeCompare(b.echeance);

export function construireContenu({
  seance,
  actionsReunionPrecedente,
  prochaine,
}: DonneesCompteRendu): ContenuCompteRendu {
  const { reunion, projets } = seance;
  const nomsParPresence = (presence: string) =>
    reunion.participants
      .filter((p) => p.presence === presence)
      // Ordre alphabétique des noms : on retrouve vite quelqu'un dans une longue liste
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'))
      .map(nomComplet);

  const parMeteo = { VERT: 0, ORANGE: 0, ROUGE: 0, SANS: 0 };
  const parStatut = Object.fromEntries(STATUTS_PROJET.map((s) => [s, 0])) as Record<
    StatutProjet,
    number
  >;
  for (const p of projets) {
    parMeteo[p.etat.meteo ?? 'SANS'] += 1;
    parStatut[p.etat.statut] += 1;
  }
  const ref = (p: { code: string; nom: string }) => ({ code: p.code, nom: p.nom });

  const precedentes = actionsReunionPrecedente.map((a) => ({ a, ligne: ligneAction(a) }));
  const ouverte = (a: ActionDetail) => STATUTS_ACTION_OUVERTE.includes(a.statut);

  const projetsCR: ProjetCR[] = projets.map((p) => ({
    code: p.code,
    nom: p.nom,
    client: p.client,
    responsables: [...p.responsables]
      .sort((a, b) => Number(b.principal) - Number(a.principal))
      .map(nomComplet)
      .join(', '),
    statut: p.etat.statut,
    meteo: p.etat.meteo,
    meteoAvant: p.avant?.meteo ?? null,
    avancement: p.etat.avancement,
    avancementAvant: p.avant?.avancement ?? null,
    dateFinPrevue: p.etat.dateFinPrevue,
    glissementJours: p.glissementJours,
    nouveau: p.nouveau,
    traite: p.traite,
    faitMarquant: p.faitMarquant,
    pointsAbordes: p.pointsAbordes,
    blocagesEvoques: p.blocagesEvoques,
    decisions: seance.decisions.filter((d) => d.projet?.code === p.code).map((d) => d.libelle),
    actions: seance.actions
      .filter((a) => a.projet?.code === p.code)
      .map(ligneAction)
      .sort(parEcheance),
  }));

  return {
    reunion: {
      numero: reunion.numero,
      titre: reunion.titre,
      date: reunion.date,
      lieu: reunion.lieu,
      animateur: nomComplet(reunion.animateur),
      secretaire: reunion.secretaire ? nomComplet(reunion.secretaire) : null,
    },
    presences: {
      presents: nomsParPresence('PRESENT'),
      absents: nomsParPresence('ABSENT'),
      excuses: nomsParPresence('EXCUSE'),
    },
    introduction: null,
    synthese: {
      parMeteo,
      parStatut,
      nouveaux: projets.filter((p) => p.nouveau).map(ref),
      passesAuRouge: projets
        .filter((p) => p.etat.meteo === 'ROUGE' && p.avant && p.avant.meteo !== 'ROUGE')
        .map(ref),
    },
    actionsPrecedentes: {
      reunionNumero: seance.actionsPrecedentes.reunion?.numero ?? null,
      faites: precedentes.filter(({ a }) => a.statut === 'FAITE').map((x) => x.ligne),
      enRetard: precedentes.filter(({ a }) => ouverte(a) && a.enRetard).map((x) => x.ligne),
      reportees: precedentes.filter(({ a }) => ouverte(a) && !a.enRetard).map((x) => x.ligne),
    },
    projets: projetsCR,
    blocagesTransverses: seance.blocagesTransverses.map((b) => ({
      libelle: b.libelle,
      projets: b.projets.map((p) => p.code),
    })),
    pointsDivers: seance.pointsDivers.map((p) => ({ sujet: p.sujet, contenu: p.contenu })),
    decisionsGenerales: seance.decisions.filter((d) => !d.projet).map((d) => d.libelle),
    nouvellesActions: seance.actions.map(ligneAction).sort(parEcheance),
    prochaineReunion: prochaine
      ? { numero: prochaine.numero, date: prochaine.date, lieu: prochaine.lieu }
      : null,
  };
}
