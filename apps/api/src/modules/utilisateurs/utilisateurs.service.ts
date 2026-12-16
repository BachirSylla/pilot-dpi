import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { CreerUtilisateur, ModifierUtilisateur, UtilisateurResume } from '@pilot-dpi/contrats';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import { HachageMotDePasse } from '../../commun/auth/hachage.js';
import { conflit, introuvable, regleMetier } from '../../commun/erreurs/erreurs.js';
import { type ClientTransaction, PrismaService } from '../../commun/prisma/prisma.service.js';
import type { Role, Utilisateur } from '../../generated/prisma/client.js';
import { versUtilisateurResume } from './utilisateurs.mapper.js';

export type PersonnePromue = Pick<Utilisateur, 'id' | 'prenom' | 'nom'>;

/** Mot de passe temporaire aléatoire (comptes créés pendant un import). */
export function genererMotDePasseTemporaire(): string {
  return randomBytes(12).toString('base64url');
}

/** Module propriétaire de la table `utilisateurs`. */
@Injectable()
export class UtilisateursService implements OnApplicationBootstrap {
  private readonly journal = new Logger(UtilisateursService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly hachage: HachageMotDePasse,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  /** Crée le premier coordinateur (ADMIN_EMAIL) s'il n'existe encore aucun utilisateur. */
  async onApplicationBootstrap(): Promise<void> {
    const { ADMIN_EMAIL, ADMIN_MOT_DE_PASSE_TEMPORAIRE, NODE_ENV } = this.config;
    if (NODE_ENV === 'test' || !ADMIN_EMAIL || !ADMIN_MOT_DE_PASSE_TEMPORAIRE) return;
    if ((await this.prisma.utilisateur.count()) > 0) return;
    await this.prisma.executerEnTantQue(null, (tx) =>
      this.creerDansTransaction(tx, {
        prenom: 'Premier',
        nom: 'Coordinateur',
        email: ADMIN_EMAIL.toLowerCase(),
        role: 'COORDINATEUR',
        motDePasseTemporaire: ADMIN_MOT_DE_PASSE_TEMPORAIRE,
      }),
    );
    this.journal.log('Premier coordinateur créé à partir de ADMIN_EMAIL.');
  }

  async lister(): Promise<UtilisateurResume[]> {
    const utilisateurs = await this.prisma.utilisateur.findMany({
      orderBy: [{ actif: 'desc' }, { nom: 'asc' }, { prenom: 'asc' }],
    });
    return utilisateurs.map(versUtilisateurResume);
  }

  /** Utilisateurs actifs, pour le rapprochement des noms à l'import. */
  listerActifs(): Promise<Pick<Utilisateur, 'id' | 'prenom' | 'nom'>[]> {
    return this.prisma.utilisateur.findMany({
      where: { actif: true },
      select: { id: true, prenom: true, nom: true },
    });
  }

  trouverParEmail(email: string): Promise<Utilisateur | null> {
    return this.prisma.utilisateur.findUnique({ where: { email: email.toLowerCase() } });
  }

  trouverParId(id: string): Promise<Utilisateur | null> {
    return this.prisma.utilisateur.findUnique({ where: { id } });
  }

  async creer(auteurId: string, donnees: CreerUtilisateur): Promise<UtilisateurResume> {
    const cree = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      this.creerDansTransaction(tx, donnees),
    );
    return versUtilisateurResume(cree);
  }

  /** Utilisé aussi par l'import, dans sa propre transaction. */
  async creerDansTransaction(
    tx: ClientTransaction,
    donnees: {
      prenom: string;
      nom: string;
      email: string;
      role: Role;
      telephone?: string;
      motDePasseTemporaire: string;
    },
  ): Promise<Utilisateur> {
    const existant = await tx.utilisateur.findUnique({ where: { email: donnees.email } });
    if (existant) throw conflit(`Un compte existe déjà avec l'adresse ${donnees.email}.`);
    return tx.utilisateur.create({
      data: {
        prenom: donnees.prenom,
        nom: donnees.nom,
        email: donnees.email,
        role: donnees.role,
        telephone: donnees.telephone ?? null,
        motDePasseHash: await this.hachage.hacher(donnees.motDePasseTemporaire),
        doitChangerMotDePasse: true,
      },
    });
  }

  async modifier(
    auteurId: string,
    id: string,
    donnees: ModifierUtilisateur,
  ): Promise<UtilisateurResume> {
    const cible = await this.trouverParId(id);
    if (!cible) throw introuvable('Utilisateur introuvable.');
    if (
      id === auteurId &&
      (donnees.actif === false || (donnees.role && donnees.role !== cible.role))
    ) {
      throw regleMetier(
        'F9',
        'Vous ne pouvez ni vous désactiver ni changer votre propre rôle. Demandez à un autre coordinateur.',
      );
    }
    // RG-13 : un membre n'est responsable d'aucun projet (lecture seule de projet_responsables)
    if (donnees.role === 'MEMBRE' && cible.role !== 'MEMBRE') {
      const projets = await this.prisma.projetResponsable.count({ where: { utilisateurId: id } });
      if (projets) {
        throw regleMetier(
          'RG-13',
          `Cette personne est responsable de ${projets} projet${projets > 1 ? 's' : ''} : retirez-la d’abord de ${projets > 1 ? 'ces projets' : 'ce projet'}, ou désactivez-la en réaffectant ses projets.`,
        );
      }
    }
    const modifie = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.utilisateur.update({ where: { id }, data: donnees }),
    );
    return versUtilisateurResume(modifie);
  }

  /**
   * RG-13 : un membre désigné responsable d'un projet devient `RESPONSABLE`, dans la
   * transaction du rattachement. Jamais de rétrogradation automatique. La table
   * `utilisateurs` n'est pas historisée (elle contient l'empreinte du mot de passe) :
   * l'appelant trace le changement avec `tracerPromotions`, une fois la transaction validée.
   */
  async promouvoirResponsables(tx: ClientTransaction, ids: string[]): Promise<PersonnePromue[]> {
    const membres = await tx.utilisateur.findMany({
      where: { id: { in: ids }, role: 'MEMBRE' },
      select: { id: true, prenom: true, nom: true },
    });
    if (membres.length) {
      await tx.utilisateur.updateMany({
        where: { id: { in: membres.map((m) => m.id) } },
        data: { role: 'RESPONSABLE' },
      });
    }
    return membres;
  }

  /** Trace applicative des promotions RG-13 (journal de l'API). */
  tracerPromotions(promus: PersonnePromue[], auteurId: string | null, contexte: string): void {
    for (const p of promus) {
      this.journal.log(
        `RG-13 : ${p.prenom} ${p.nom} (${p.id}) passe de MEMBRE à RESPONSABLE ` +
          `(${contexte}, par ${auteurId ?? 'import'}).`,
      );
    }
  }

  /** Désactivation dans la transaction de l'appelant (réaffectation, RG-15). */
  async desactiverDansTransaction(
    tx: ClientTransaction,
    auteurId: string,
    id: string,
  ): Promise<void> {
    if (id === auteurId) {
      throw regleMetier(
        'F9',
        'Vous ne pouvez pas vous désactiver vous-même. Demandez à un autre coordinateur.',
      );
    }
    const { count } = await tx.utilisateur.updateMany({ where: { id }, data: { actif: false } });
    if (!count) throw introuvable('Utilisateur introuvable.');
  }

  async reinitialiserMotDePasse(auteurId: string, id: string, motDePasse: string): Promise<void> {
    if (!(await this.trouverParId(id))) throw introuvable('Utilisateur introuvable.');
    const empreinte = await this.hachage.hacher(motDePasse);
    await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.utilisateur.update({
        where: { id },
        data: { motDePasseHash: empreinte, doitChangerMotDePasse: true },
      }),
    );
  }

  /** Appelé par le module auth après un changement de mot de passe réussi. */
  async enregistrerMotDePasse(id: string, empreinte: string): Promise<Utilisateur> {
    return this.prisma.executerEnTantQue(id, (tx) =>
      tx.utilisateur.update({
        where: { id },
        data: { motDePasseHash: empreinte, doitChangerMotDePasse: false },
      }),
    );
  }

  async enregistrerConnexion(id: string, date: Date): Promise<void> {
    await this.prisma.executerEnTantQue(id, (tx) =>
      tx.utilisateur.update({ where: { id }, data: { derniereConnexion: date } }),
    );
  }
}
