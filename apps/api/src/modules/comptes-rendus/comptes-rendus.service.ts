import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type CompteRenduDetail,
  type ContenuCompteRendu,
  peut,
  type Role,
} from '@pilot-dpi/contrats';
import { conflit, introuvable } from '../../commun/erreurs/erreurs.js';
import {
  GENERATEUR_PDF,
  type GenerateurPdf,
  STOCKAGE_FICHIERS,
  type StockageFichiers,
} from '../../commun/fichiers/fichiers.module.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { Horloge } from '../../commun/temps/horloge.js';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import type { CompteRendu, Prisma } from '../../generated/prisma/client.js';
import { ActionsService } from '../actions/actions.service.js';
import { gabaritCompteRendu } from '../notifications/gabarits.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  EVENEMENT_REUNION_CLOTUREE,
  type ReunionCloturee,
} from '../reunions/reunions.evenements.js';
import { ReunionsService } from '../reunions/reunions.service.js';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service.js';
import { construireContenu } from './comptes-rendus.construction.js';
import { rendreCompteRendu } from './comptes-rendus.gabarit.js';

interface Moi {
  id: string;
  role: Role;
}

/** Objet concerné des notifications de diffusion, pour joindre le PDF. */
const ENTITE = 'compte_rendu';

const INCLURE = {
  reunion: { select: { numero: true, date: true, statut: true } },
  diffusePar: { select: { id: true, prenom: true, nom: true } },
} satisfies Prisma.CompteRenduInclude;
type CompteRenduComplet = Prisma.CompteRenduGetPayload<{ include: typeof INCLURE }>;

export const nomFichierPdf = (numero: number, version: number) =>
  `compte-rendu-reunion-${numero}${version > 1 ? `-v${version}` : ''}.pdf`;

const modifieDepuisDiffusion = (cr: CompteRendu) =>
  cr.statut !== 'BROUILLON' && !!cr.diffuseAt && cr.updatedAt.getTime() > cr.diffuseAt.getTime();

/**
 * Module propriétaire de `comptes_rendus` (F4). Le brouillon est construit à la clôture à
 * partir de la séance (services publics des réunions et des actions), relu et corrigé par
 * le coordinateur, puis diffusé par la file des notifications avec le PDF joint.
 */
@Injectable()
export class ComptesRendusService implements OnModuleInit {
  private readonly journal = new Logger(ComptesRendusService.name);

  constructor(
    @Inject(CONFIGURATION) private readonly config: Configuration,
    @Inject(STOCKAGE_FICHIERS) private readonly stockage: StockageFichiers,
    @Inject(GENERATEUR_PDF) private readonly generateurPdf: GenerateurPdf,
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
    private readonly reunions: ReunionsService,
    private readonly actions: ActionsService,
    private readonly utilisateurs: UtilisateursService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.notifications.declarerPiecesJointes(ENTITE, async (id) => {
      const cr = await this.prisma.compteRendu.findUnique({ where: { id }, include: INCLURE });
      if (!cr) throw new Error('Compte rendu introuvable.');
      return [
        {
          nom: nomFichierPdf(cr.reunion.numero, cr.version),
          contenu: await this.pdfStocke(cr),
          type: 'application/pdf',
        },
      ];
    });
  }

  // ---------------------------------------------------------------------------
  // Génération
  // ---------------------------------------------------------------------------

  /** À la clôture : le brouillon est prêt quand le coordinateur quitte la séance. */
  @OnEvent(EVENEMENT_REUNION_CLOTUREE, { async: true, promisify: true })
  async aLaCloture(evenement: ReunionCloturee): Promise<void> {
    try {
      await this.generer(evenement.numero);
    } catch (erreur) {
      // Rattrapé à la première lecture par le coordinateur (generer est idempotent)
      this.journal.error(`Compte rendu de la réunion n° ${evenement.numero} : ${String(erreur)}`);
    }
  }

  /** Construit le brouillon s'il n'existe pas encore. Idempotent. */
  async generer(numero: number, auteurId: string | null = null): Promise<CompteRenduComplet> {
    const existant = await this.charger(numero);
    if (existant) return existant;
    const seance = await this.reunions.seance(numero);
    if (seance.reunion.statut !== 'CLOTUREE') {
      throw conflit(`La réunion n° ${numero} n'est pas clôturée.`);
    }
    const precedente = seance.actionsPrecedentes.reunion;
    const [actionsReunionPrecedente, { planifiees }] = await Promise.all([
      precedente
        ? this.actions.chercher({ reunionOrigine: { numero: precedente.numero } })
        : Promise.resolve([]),
      this.reunions.lister(),
    ]);
    const prochaine =
      [...planifiees]
        .filter((r) => r.date > seance.reunion.date)
        .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
    const contenu = construireContenu({ seance, actionsReunionPrecedente, prochaine });
    await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.compteRendu.upsert({
        where: { reunionId: seance.reunion.id },
        create: { reunionId: seance.reunion.id, contenu },
        update: {},
      }),
    );
    return (await this.charger(numero))!;
  }

  // ---------------------------------------------------------------------------
  // Lecture
  // ---------------------------------------------------------------------------

  private charger(numero: number): Promise<CompteRenduComplet | null> {
    return this.prisma.compteRendu.findFirst({ where: { reunion: { numero } }, include: INCLURE });
  }

  /**
   * Un compte rendu diffusé est lisible par tous ; un brouillon, par le coordinateur seul.
   * Si la génération à la clôture a échoué, la lecture du coordinateur la relance.
   */
  private async lisible(moi: Moi, numero: number): Promise<CompteRenduComplet> {
    const gestionnaire = peut(moi.role, 'gererComptesRendus');
    const cr = await this.charger(numero);
    if (cr && (cr.statut !== 'BROUILLON' || gestionnaire)) return cr;
    if (!cr && gestionnaire) {
      const reunion = await this.reunions.detail(numero);
      if (reunion.statut === 'CLOTUREE') return this.generer(numero, moi.id);
      throw introuvable(`La réunion n° ${numero} n'est pas encore clôturée.`);
    }
    throw introuvable(`Le compte rendu de la réunion n° ${numero} n'est pas encore diffusé.`);
  }

  async lire(moi: Moi, numero: number): Promise<CompteRenduDetail> {
    return this.versDetail(await this.lisible(moi, numero));
  }

  async html(moi: Moi, numero: number): Promise<string> {
    return this.rendre(await this.lisible(moi, numero), false);
  }

  /** PDF : celui de la version diffusée ; pour un brouillon, un aperçu non conservé. */
  async pdf(moi: Moi, numero: number): Promise<{ nom: string; contenu: Buffer }> {
    const cr = await this.lisible(moi, numero);
    const contenu =
      cr.statut === 'BROUILLON'
        ? await this.generateurPdf.depuisHtml(this.rendre(cr, true))
        : await this.pdfStocke(cr);
    return { nom: nomFichierPdf(numero, cr.version), contenu };
  }

  // ---------------------------------------------------------------------------
  // Relecture et diffusion (coordinateur)
  // ---------------------------------------------------------------------------

  /**
   * Correction. Après diffusion, chaque modification crée une nouvelle version et
   * régénère le PDF ; elle n'est envoyée qu'au prochain clic sur « Envoyer ».
   */
  async modifier(
    moi: Moi,
    numero: number,
    contenu: ContenuCompteRendu,
  ): Promise<CompteRenduDetail> {
    const cr = await this.lisible(moi, numero);
    // L'en-tête (numéro, date, lieu, animation) vient de la réunion : il ne se corrige pas ici
    const corrige: ContenuCompteRendu = {
      ...contenu,
      reunion: (cr.contenu as unknown as ContenuCompteRendu).reunion,
    };
    const nouvelleVersion = cr.statut === 'BROUILLON' ? cr.version : cr.version + 1;
    const fichierPdf =
      cr.statut === 'BROUILLON'
        ? null
        : await this.enregistrerPdf(numero, nouvelleVersion, corrige, cr.statut);
    await this.prisma.executerEnTantQue(moi.id, (tx) =>
      tx.compteRendu.update({
        where: { id: cr.id },
        data: { contenu: corrige, version: nouvelleVersion, fichierPdf: fichierPdf ?? undefined },
      }),
    );
    return this.lire(moi, numero);
  }

  /**
   * « Envoyer » : PDF de la version courante, statut DIFFUSE, puis un e-mail par
   * participant de la réunion (présent ou non), PDF joint, par la file des notifications.
   */
  async diffuser(moi: Moi, numero: number): Promise<CompteRenduDetail> {
    const cr = await this.lisible(moi, numero);
    if (cr.statut !== 'BROUILLON' && !modifieDepuisDiffusion(cr)) {
      throw conflit(`La version ${cr.version} de ce compte rendu a déjà été envoyée.`);
    }
    const contenu = cr.contenu as unknown as ContenuCompteRendu;
    const fichierPdf = await this.enregistrerPdf(numero, cr.version, contenu, 'DIFFUSE');
    const destinataires = await this.destinataires(numero);
    const maintenant = this.horloge.maintenant();
    const lien = new URL(`/reunions/${numero}/compte-rendu`, this.config.URL_WEB).toString();

    await this.prisma.executerEnTantQue(moi.id, async (tx) => {
      await tx.compteRendu.update({
        where: { id: cr.id },
        data: {
          statut: 'DIFFUSE',
          fichierPdf,
          diffuseAt: maintenant,
          diffuseParId: moi.id,
          // Même instant : « modifié depuis la diffusion » se lit en comparant les deux
          updatedAt: maintenant,
        },
      });
      await this.notifications.planifier(
        destinataires.map((d) => ({
          destinataireId: d.id,
          type: 'COMPTE_RENDU',
          entiteType: ENTITE,
          entiteId: cr.id,
          ...gabaritCompteRendu({
            prenom: d.prenom,
            numero,
            date: contenu.reunion.date,
            version: cr.version,
            nomFichier: nomFichierPdf(numero, cr.version),
            lien,
          }),
        })),
        tx,
      );
    });
    return this.lire(moi, numero);
  }

  // ---------------------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------------------

  private rendre(cr: CompteRenduComplet, pourPdf: boolean): string {
    return rendreCompteRendu(cr.contenu as unknown as ContenuCompteRendu, {
      statut: cr.statut,
      version: cr.version,
      pourPdf,
      genereLe: (cr.diffuseAt ?? cr.genereAt).toISOString(),
    });
  }

  private async enregistrerPdf(
    numero: number,
    version: number,
    contenu: ContenuCompteRendu,
    statut: CompteRendu['statut'],
  ): Promise<string> {
    const html = rendreCompteRendu(contenu, {
      statut,
      version,
      pourPdf: true,
      genereLe: this.horloge.maintenant().toISOString(),
    });
    const pdf = await this.generateurPdf.depuisHtml(html);
    return this.stockage.enregistrer(
      `comptes-rendus/${numero}/${nomFichierPdf(numero, version)}`,
      pdf,
    );
  }

  /** Le PDF conservé de la version diffusée ; régénéré s'il manque sur le disque. */
  private async pdfStocke(cr: CompteRenduComplet): Promise<Buffer> {
    if (cr.fichierPdf) {
      try {
        return await this.stockage.lire(cr.fichierPdf);
      } catch {
        this.journal.warn(`PDF ${cr.fichierPdf} absent du stockage : régénération.`);
      }
    }
    return this.generateurPdf.depuisHtml(this.rendre(cr, true));
  }

  private async destinataires(numero: number) {
    const [reunion, utilisateurs] = await Promise.all([
      this.reunions.detail(numero),
      this.utilisateurs.lister(),
    ]);
    const actifs = new Map(utilisateurs.filter((u) => u.actif).map((u) => [u.id, u]));
    return reunion.participants.flatMap((p) => actifs.get(p.id) ?? []);
  }

  private async versDetail(cr: CompteRenduComplet): Promise<CompteRenduDetail> {
    return {
      id: cr.id,
      reunion: { numero: cr.reunion.numero, date: cr.reunion.date.toISOString() },
      statut: cr.statut,
      version: cr.version,
      contenu: cr.contenu as unknown as ContenuCompteRendu,
      genereAt: cr.genereAt.toISOString(),
      diffuseAt: cr.diffuseAt?.toISOString() ?? null,
      diffusePar: cr.diffusePar,
      modifieDepuisDiffusion: modifieDepuisDiffusion(cr),
      nbDestinataires: (await this.destinataires(cr.reunion.numero)).length,
    };
  }
}
