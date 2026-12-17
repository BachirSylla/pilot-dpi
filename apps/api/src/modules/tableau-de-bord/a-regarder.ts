import type { AlerteResume, ElementARegarder, Meteo } from '@pilot-dpi/contrats';
import type { UtilisateurRequete } from '../../commun/auth/utilisateur-requete.js';
import { formaterPourcent } from '../../commun/documents/formats.js';
import { joursEntre } from '../alertes/alertes.calcul.js';
import { jour } from '../projets/projets.mapper.js';

/**
 * « À regarder en premier » (RG-28, D82), par groupe :
 * 1. projets rouges, ceux passés au rouge depuis la dernière réunion d'abord ;
 * 2. projets avec une alerte critique (date dépassée…) ;
 * 3. projets orange, reculs d'avancement et autres alertes ;
 * 4. actions en retard, les plus en retard d'abord.
 * Dans chaque groupe, le plus ancien problème en premier. Les fiches pas à jour n'y sont
 * pas : le bandeau de la prochaine réunion les porte.
 */
export function composerARegarder(
  role: UtilisateurRequete['role'],
  aujourdhui: string,
  actifs: {
    id: string;
    code: string;
    nom: string;
    meteo: Meteo | null;
    avancement: number;
    dateFinPrevue: Date | null;
    derniereMiseAJour: Date | null;
  }[],
  photo: Map<string, { meteo: Meteo | null; avancement: number }>,
  alertes: AlerteResume[],
): ElementARegarder[] {
  const elements: (ElementARegarder & { groupe: number; depuis: number })[] = [];
  const alertesDe = (code: string) =>
    alertes.filter(
      (a) =>
        a.projet?.code === code && a.type !== 'ACTION_EN_RETARD' && a.type !== 'FICHE_NON_A_JOUR',
    );
  const maintenant = Date.parse(`${aujourdhui}T23:59:59.999Z`);

  for (const p of actifs) {
    const siennes = alertesDe(p.code);
    const avant = photo.get(p.id);
    const raisons: string[] = [];
    // Début du problème le plus ancien : date de fin dépassée, détection d'une alerte,
    // sinon dernière mise à jour de la fiche (passage au rouge, recul)
    const debuts: number[] = [];
    const parFiche = p.derniereMiseAJour?.getTime() ?? maintenant;
    const passeAuRouge = p.meteo === 'ROUGE' && !!avant && avant.meteo !== 'ROUGE';
    const recul = !!avant && p.avancement < avant.avancement;
    if (passeAuRouge) {
      raisons.push('Passé au rouge');
      debuts.push(parFiche);
    }
    for (const a of siennes) {
      if (a.type === 'DATE_DEPASSEE' && p.dateFinPrevue) {
        raisons.push(
          p.meteo === 'VERT'
            ? a.message
            : `Fin prévue dépassée de ${joursEntre(jour(p.dateFinPrevue)!, aujourdhui)} j`,
        );
        debuts.push(p.dateFinPrevue.getTime());
      } else {
        raisons.push(a.type === 'METEO_SANS_ACTION' ? 'Aucune action ouverte' : a.message);
        debuts.push(Date.parse(a.detecteeAt));
      }
    }
    if (recul) {
      raisons.push(
        `Recul d’avancement : ${formaterPourcent(avant.avancement)} → ${formaterPourcent(p.avancement)}`,
      );
      debuts.push(parFiche);
    }
    if (!raisons.length && (p.meteo === 'ROUGE' || p.meteo === 'ORANGE')) {
      raisons.push(p.meteo === 'ROUGE' ? 'Météo rouge' : 'Météo orange');
      debuts.push(parFiche);
    }
    if (!raisons.length) continue;
    const critique = siennes.some((a) => a.niveau === 'CRITIQUE');
    elements.push({
      genre: 'PROJET',
      niveau: critique ? 'CRITIQUE' : 'ATTENTION',
      code: p.code,
      meteo: p.meteo,
      titre: p.nom,
      raisons,
      lien: `/projets/${p.code}`,
      groupe: p.meteo === 'ROUGE' ? (passeAuRouge ? 0 : 1) : critique ? 2 : 3,
      depuis: Math.min(...debuts),
    });
  }

  for (const a of alertes.filter((a) => a.type === 'ACTION_EN_RETARD' && a.action)) {
    const action = a.action!;
    const retard = joursEntre(action.echeance, aujourdhui);
    elements.push({
      genre: 'ACTION',
      niveau: a.niveau,
      code: a.projet?.code ?? null,
      meteo: null,
      titre: action.libelle,
      raisons: [`Action · ${action.responsable} · en retard de ${retard} j`],
      lien:
        role === 'COORDINATEUR'
          ? '/mes-actions?vue=toutes'
          : a.projet
            ? `/projets/${a.projet.code}`
            : '/mes-actions',
      groupe: 4,
      // Les plus en retard d'abord : l'échéance la plus ancienne
      depuis: Date.parse(`${action.echeance}T00:00:00.000Z`),
    });
  }

  return elements
    .sort(
      (a, b) =>
        a.groupe - b.groupe ||
        a.depuis - b.depuis ||
        (a.code ?? '').localeCompare(b.code ?? '') ||
        a.titre.localeCompare(b.titre, 'fr'),
    )
    .map(({ groupe: _groupe, depuis: _depuis, ...element }) => element);
}
