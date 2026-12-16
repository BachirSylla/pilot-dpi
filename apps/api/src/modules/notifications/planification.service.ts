import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { STATUTS_ACTION_OUVERTE } from '@pilot-dpi/contrats';
import { dateDuJour } from '../../commun/temps/horloge.js';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import { ActionsService } from '../actions/actions.service.js';
import { ParametresService } from '../parametres/parametres.service.js';
import { ProjetsService } from '../projets/projets.service.js';
import {
  EVENEMENT_REUNION_PLANIFIEE,
  type ReunionPlanifiee,
} from '../reunions/reunions.evenements.js';
import { ReunionsService } from '../reunions/reunions.service.js';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service.js';
import { gabaritInvitation, gabaritRappel, gabaritRelance, type MotifRelance } from './gabarits.js';
import { NotificationsService, type NouvelleNotification } from './notifications.service.js';

/** `AAAA-MM-JJ` décalé de n jours. */
export function decalerJour(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Lundi ? (pour une date `AAAA-MM-JJ`) */
const estLundi = (jour: string) => new Date(`${jour}T12:00:00Z`).getUTCDay() === 1;

/**
 * Motif de relance d'une action ouverte (docs/04-regles-metier.md §5) : la veille de
 * l'échéance (RELANCE_ACTION_JOURS_AVANT), le lendemain de l'échéance, puis chaque lundi
 * tant qu'elle reste en retard. Null : pas de relance aujourd'hui.
 */
export function motifRelance(
  echeance: string,
  aujourdhui: string,
  joursAvant: number,
): MotifRelance | null {
  if (echeance === decalerJour(aujourdhui, joursAvant)) return 'BIENTOT';
  if (echeance === decalerJour(aujourdhui, -1)) return 'ECHUE';
  if (echeance < aujourdhui && estLundi(aujourdhui)) return 'EN_RETARD';
  return null;
}

/**
 * Ce qui part, à qui et quand : invitations (à la planification et au changement de
 * date), rappels de mise à jour et relances d'actions. Chaque passage est idempotent :
 * une tâche relancée le même jour ne renvoie rien.
 */
@Injectable()
export class PlanificationNotificationsService {
  private readonly journal = new Logger(PlanificationNotificationsService.name);

  constructor(
    @Inject(CONFIGURATION) private readonly config: Configuration,
    private readonly notifications: NotificationsService,
    private readonly reunions: ReunionsService,
    private readonly projets: ProjetsService,
    private readonly actions: ActionsService,
    private readonly utilisateurs: UtilisateursService,
    private readonly parametres: ParametresService,
  ) {}

  private lien(chemin: string): string {
    return new URL(chemin, this.config.URL_WEB).toString();
  }

  /** Invitation : tous les utilisateurs actifs. Une erreur ne remonte jamais à l'émetteur. */
  @OnEvent(EVENEMENT_REUNION_PLANIFIEE, { async: true, promisify: true })
  async inviter(evenement: ReunionPlanifiee): Promise<number> {
    try {
      const reunion = await this.reunions.detail(evenement.numero);
      const actifs = (await this.utilisateurs.lister()).filter((u) => u.actif);
      const lignes: NouvelleNotification[] = actifs.map((u) => ({
        destinataireId: u.id,
        type: 'INVITATION_REUNION',
        entiteType: 'reunion',
        entiteId: reunion.id,
        ...gabaritInvitation({
          prenom: u.prenom,
          reunion,
          reprogrammee: evenement.reprogrammee ?? false,
          lien: this.lien('/projets'),
        }),
      }));
      return await this.notifications.planifier(lignes);
    } catch (erreur) {
      this.journal.error(`Invitations de la réunion n° ${evenement.numero} : ${String(erreur)}`);
      return 0;
    }
  }

  /**
   * RAPPEL_MISE_A_JOUR : `RAPPEL_JOURS_AVANT_REUNION` jours avant une réunion planifiée,
   * un seul e-mail par responsable dont au moins une fiche n'est pas à jour.
   */
  async planifierRappels(aujourdhui: string): Promise<number> {
    const jours = await this.parametres.lireEntier('RAPPEL_JOURS_AVANT_REUNION');
    const cible = decalerJour(aujourdhui, jours);
    const { planifiees } = await this.reunions.lister();
    const reunions = planifiees.filter((r) => dateDuJour(new Date(r.date)) === cible);
    let total = 0;
    for (const resume of reunions) {
      const reunion = await this.reunions.detail(resume.numero);
      const dejaPrevenus = await this.notifications.dejaPrevenus(
        'RAPPEL_MISE_A_JOUR',
        'reunion',
        reunion.id,
      );
      const lignes: NouvelleNotification[] = (await this.projets.fichesParResponsable())
        .filter((r) => r.projets.some((p) => !p.ficheAJour))
        .filter((r) => !dejaPrevenus.has(r.utilisateur.id))
        .map((r) => ({
          destinataireId: r.utilisateur.id,
          type: 'RAPPEL_MISE_A_JOUR',
          entiteType: 'reunion',
          entiteId: reunion.id,
          ...gabaritRappel({
            prenom: r.utilisateur.prenom,
            reunion,
            projets: r.projets,
            lien: this.lien(`/projets?responsableId=${r.utilisateur.id}`),
          }),
        }));
      total += await this.notifications.planifier(lignes);
    }
    return total;
  }

  /** RELANCE_ACTION : un e-mail par personne et par jour au plus, regroupant ses actions. */
  async planifierRelances(aujourdhui: string): Promise<number> {
    const joursAvant = await this.parametres.lireEntier('RELANCE_ACTION_JOURS_AVANT');
    const ouvertes = await this.actions.chercher({
      statut: { in: [...STATUTS_ACTION_OUVERTE] },
      responsable: { actif: true },
    });
    const parPersonne = new Map<
      string,
      { prenom: string; actions: Parameters<typeof gabaritRelance>[0]['actions'] }
    >();
    for (const a of ouvertes) {
      const motif = motifRelance(a.echeance, aujourdhui, joursAvant);
      if (!motif) continue;
      const entree = parPersonne.get(a.responsable.id) ?? {
        prenom: a.responsable.prenom,
        actions: [],
      };
      entree.actions.push({
        libelle: a.libelle,
        echeance: a.echeance,
        projet: a.projet?.code ?? null,
        motif,
      });
      parPersonne.set(a.responsable.id, entree);
    }
    const dejaPrevenus = await this.notifications.dejaPrevenus(
      'RELANCE_ACTION',
      'relance',
      aujourdhui,
    );
    const lignes: NouvelleNotification[] = [...parPersonne]
      .filter(([id]) => !dejaPrevenus.has(id))
      .map(([id, { prenom, actions }]) => ({
        destinataireId: id,
        type: 'RELANCE_ACTION',
        entiteType: 'relance',
        entiteId: aujourdhui,
        ...gabaritRelance({ prenom, actions, lien: this.lien('/mes-actions') }),
      }));
    return this.notifications.planifier(lignes);
  }
}
