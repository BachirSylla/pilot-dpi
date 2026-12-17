import {
  JOURS_RETARD_ACTION_CRITIQUE,
  LIBELLES_METEO,
  type Meteo,
  type NiveauAlerte,
  type StatutAction,
  type StatutJalon,
  type StatutProjet,
  type TypeAlerte,
} from '@pilot-dpi/contrats';
import { formaterDate, formaterPourcent as pourcent } from '../../commun/documents/formats.js';

/** Ce que la tâche horaire lit, déjà réduit à l'utile. Dates `AAAA-MM-JJ` (Dakar). */
export interface DonneesAlertes {
  projets: {
    id: string;
    code: string;
    statut: StatutProjet;
    meteo: Meteo | null;
    avancement: number;
    dateFinPrevue: string | null;
    ficheAJour: boolean;
    nbActionsOuvertes: number;
    /** Photos des réunions clôturées, la plus récente d'abord */
    snapshots: { avancement: number; jour: string }[];
  }[];
  jalons: {
    id: string;
    projetId: string;
    libelle: string;
    dateFinPrevue: string;
    statut: StatutJalon;
  }[];
  actions: {
    id: string;
    projetId: string | null;
    statut: StatutAction;
    echeance: string;
  }[];
  /** Réunions PLANIFIEE à venir */
  reunions: { id: string; numero: number; jour: string }[];
}

export interface Seuils {
  rappelJoursAvantReunion: number;
  stagnationReunions: number;
  blocageFinPourcent: number;
  blocageFinJours: number;
}

export interface AlerteCalculee {
  type: TypeAlerte;
  niveau: NiveauAlerte;
  cle: string;
  message: string;
  projetId: string | null;
  actionId: string | null;
}

/** Nombre de jours de `debut` à `fin` (dates `AAAA-MM-JJ`). */
export function joursEntre(debut: string, fin: string): number {
  return Math.round(
    (Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${debut}T00:00:00Z`)) / 86_400_000,
  );
}

/**
 * Les alertes qui devraient être actives aujourd'hui (docs/04-regles-metier.md §4).
 * Fonction pure : les messages restent stables d'un jour à l'autre tant que la situation
 * ne change pas, pour que la tâche horaire ne réécrive pas les alertes sans raison.
 */
export function calculerAlertes(
  donnees: DonneesAlertes,
  seuils: Seuils,
  aujourdhui: string,
): AlerteCalculee[] {
  const alertes: AlerteCalculee[] = [];
  const ajouter = (
    type: TypeAlerte,
    sujet: string,
    niveau: NiveauAlerte,
    message: string,
    projetId: string | null,
    actionId: string | null = null,
  ) => alertes.push({ type, niveau, cle: `${type}:${sujet}`, message, projetId, actionId });

  // FICHE_NON_A_JOUR : réunion planifiée dans RAPPEL_JOURS jours au plus
  const prochaines = donnees.reunions.filter((r) => {
    const ecart = joursEntre(aujourdhui, r.jour);
    return ecart >= 0 && ecart <= seuils.rappelJoursAvantReunion;
  });

  for (const p of donnees.projets) {
    const terminee = p.statut === 'TERMINE';

    for (const r of prochaines) {
      if (!terminee && !p.ficheAJour) {
        ajouter(
          'FICHE_NON_A_JOUR',
          `${p.id}:${r.id}`,
          'ATTENTION',
          `Fiche pas à jour pour la réunion n° ${r.numero} du ${formaterDate(r.jour)}`,
          p.id,
        );
      }
    }

    // PROJET_STAGNANT : EN_COURS, < 100, avancement identique sur N photos et aujourd'hui
    const n = seuils.stagnationReunions;
    if (p.statut === 'EN_COURS' && p.avancement < 100 && n > 0 && p.snapshots.length >= n) {
      if (p.snapshots.slice(0, n).every((s) => s.avancement === p.avancement)) {
        ajouter(
          'PROJET_STAGNANT',
          p.id,
          'ATTENTION',
          `Avancement figé à ${pourcent(p.avancement)} depuis ${n} réunion${n > 1 ? 's' : ''}`,
          p.id,
        );
      }
    }

    // BLOQUE_EN_FIN : EN_COURS, entre le seuil et 99 %, depuis plus de N jours. La durée
    // part du premier snapshot de la série continue au-dessus du seuil.
    if (
      p.statut === 'EN_COURS' &&
      p.avancement >= seuils.blocageFinPourcent &&
      p.avancement < 100
    ) {
      let debut: string | null = null;
      for (const s of p.snapshots) {
        if (s.avancement < seuils.blocageFinPourcent) break;
        debut = s.jour;
      }
      if (debut && joursEntre(debut, aujourdhui) > seuils.blocageFinJours) {
        ajouter(
          'BLOQUE_EN_FIN',
          p.id,
          'ATTENTION',
          `Bloqué à ${pourcent(p.avancement)}, au-dessus de ${pourcent(seuils.blocageFinPourcent)} depuis le ${formaterDate(debut)}`,
          p.id,
        );
      }
    }

    // DATE_DEPASSEE
    if (
      p.dateFinPrevue &&
      p.dateFinPrevue < aujourdhui &&
      p.statut !== 'TERMINE' &&
      p.statut !== 'SUSPENDU'
    ) {
      ajouter(
        'DATE_DEPASSEE',
        p.id,
        'CRITIQUE',
        // Au vert malgré la date dépassée : l'une des deux informations est fausse (D82)
        p.meteo === 'VERT'
          ? `Fin prévue dépassée de ${joursEntre(p.dateFinPrevue, aujourdhui)} j, mais au vert : date ou météo à mettre à jour`
          : `Fin prévue le ${formaterDate(p.dateFinPrevue)}, dépassée`,
        p.id,
      );
    }

    // METEO_SANS_ACTION : ROUGE → critique, ORANGE → attention
    if ((p.meteo === 'ROUGE' || p.meteo === 'ORANGE') && p.nbActionsOuvertes === 0) {
      ajouter(
        'METEO_SANS_ACTION',
        p.id,
        p.meteo === 'ROUGE' ? 'CRITIQUE' : 'ATTENTION',
        `Météo ${LIBELLES_METEO[p.meteo].toLowerCase()} sans aucune action ouverte`,
        p.id,
      );
    }
  }

  // JALON_EN_RETARD
  for (const j of donnees.jalons) {
    if ((j.statut === 'A_VENIR' || j.statut === 'EN_COURS') && j.dateFinPrevue < aujourdhui) {
      ajouter(
        'JALON_EN_RETARD',
        j.id,
        'ATTENTION',
        `Jalon « ${j.libelle} » prévu le ${formaterDate(j.dateFinPrevue)}`,
        j.projetId,
      );
    }
  }

  // ACTION_EN_RETARD : critique au-delà de 7 jours de retard
  for (const a of donnees.actions) {
    if ((a.statut === 'A_FAIRE' || a.statut === 'EN_COURS') && a.echeance < aujourdhui) {
      const retard = joursEntre(a.echeance, aujourdhui);
      ajouter(
        'ACTION_EN_RETARD',
        a.id,
        retard > JOURS_RETARD_ACTION_CRITIQUE ? 'CRITIQUE' : 'ATTENTION',
        `Échéance du ${formaterDate(a.echeance)} dépassée`,
        a.projetId,
        a.id,
      );
    }
  }

  return alertes;
}
