import { Injectable } from '@nestjs/common';
import {
  CHAMP_VALIDATION_FICHE,
  CHAMPS_HISTORIQUE,
  CHAMPS_HISTORIQUE_BUDGET,
  CHAMPS_REFERENCE,
  type ChangementHistorique,
  type EntiteHistorique,
  ENTITES_HISTORIQUE,
  type EvenementHistorique,
  type HistoriqueProjet,
  type OperationHistorique,
  type PointAvancement,
  type Role,
} from '@pilot-dpi/contrats';
import { introuvable } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { Horloge } from '../../commun/temps/horloge.js';

interface LigneHistorique {
  id: bigint;
  entite: string;
  entite_id: string;
  operation: OperationHistorique;
  champ: string | null;
  ancienne_valeur: string | null;
  nouvelle_valeur: string | null;
  auteur_id: string | null;
  date_modification: Date;
}

type Objet = Record<string, unknown>;

/** Nombre maximal d'événements renvoyés (les plus récents). */
const LIMITE_EVENEMENTS = 300;

/**
 * Lecture seule de la table `historique` (écrite uniquement par le trigger), traduite
 * en événements lisibles : « Avancement : 80 % → 98 % · Prénom NOM · il y a 5 min ».
 */
@Injectable()
export class HistoriqueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly horloge: Horloge,
  ) {}

  /**
   * Repères de l'en-tête de la fiche, lus dans l'historique (sans colonne dédiée) :
   * depuis quand la météo a sa valeur actuelle, et qui a validé la fiche en dernier.
   */
  async reperesFiche(projetId: string): Promise<{
    meteoDepuis: string | null;
    derniereMiseAJourPar: { id: string; prenom: string; nom: string } | null;
  }> {
    const auteur = { select: { id: true, prenom: true, nom: true } } as const;
    const [meteo, creation, validation] = await Promise.all([
      this.prisma.historique.findFirst({
        where: { entite: 'projets', entiteId: projetId, operation: 'MODIFICATION', champ: 'meteo' },
        orderBy: [{ dateModification: 'desc' }, { id: 'desc' }],
        select: { dateModification: true },
      }),
      this.prisma.historique.findFirst({
        where: { entite: 'projets', entiteId: projetId, operation: 'CREATION' },
        select: { dateModification: true },
      }),
      this.prisma.historique.findFirst({
        where: {
          entite: 'projets',
          entiteId: projetId,
          operation: 'MODIFICATION',
          champ: CHAMP_VALIDATION_FICHE,
        },
        orderBy: [{ dateModification: 'desc' }, { id: 'desc' }],
        select: { auteur },
      }),
    ]);
    // Sans changement de météo depuis la création, elle date de la création du projet
    const depuis = meteo?.dateModification ?? creation?.dateModification ?? null;
    return {
      meteoDepuis: depuis?.toISOString() ?? null,
      derniereMiseAJourPar: validation?.auteur ?? null,
    };
  }

  async duProjet(code: string, role: Role): Promise<HistoriqueProjet> {
    const projet = await this.prisma.projet.findUnique({
      where: { code: code.toUpperCase() },
      select: { id: true, avancement: true, meteo: true },
    });
    if (!projet) throw introuvable(`Le projet ${code} n'existe pas.`);

    const lignes = await this.lignes(projet.id);
    const evenements = await this.evenements(lignes, role);
    return { evenements, courbe: await this.courbe(projet) };
  }

  /**
   * Lignes qui concernent le projet : le projet et ses responsables (rattachés au projet
   * par le trigger), ses jalons, risques et actions (y compris supprimés : retrouvés par
   * le `projet_id` de leur ligne de création ou de suppression), ses blocages.
   */
  private lignes(projetId: string): Promise<LigneHistorique[]> {
    return this.prisma.$queryRaw<LigneHistorique[]>`
      WITH objets AS (
        SELECT 'projets'::text AS entite, ${projetId}::text AS entite_id
        UNION SELECT 'projet_responsables', ${projetId}::text
        UNION
        SELECT h.entite, h.entite_id FROM historique h
         WHERE h.entite IN ('jalons', 'risques', 'actions')
           AND h.operation <> 'MODIFICATION'
           AND COALESCE(h.nouvelle_valeur, h.ancienne_valeur)::jsonb ->> 'projet_id' = ${projetId}::text
        UNION SELECT 'jalons', id::text FROM jalons WHERE projet_id = ${projetId}::uuid
        UNION SELECT 'risques', id::text FROM risques WHERE projet_id = ${projetId}::uuid
        UNION SELECT 'actions', id::text FROM actions WHERE projet_id = ${projetId}::uuid
        UNION SELECT 'blocages', blocage_id::text FROM blocage_projets WHERE projet_id = ${projetId}::uuid
      )
      SELECT h.id, h.entite, h.entite_id, h.operation, h.champ,
             h.ancienne_valeur, h.nouvelle_valeur, h.auteur_id, h.date_modification
        FROM historique h
        JOIN objets o ON o.entite = h.entite AND o.entite_id = h.entite_id
       ORDER BY h.date_modification DESC, h.id DESC
       LIMIT 5000`;
  }

  private async evenements(lignes: LigneHistorique[], role: Role): Promise<EvenementHistorique[]> {
    // Une transaction = un même horodatage : on regroupe par objet et par opération
    const groupes = new Map<string, LigneHistorique[]>();
    for (const l of lignes) {
      // Une création ou une suppression est un événement à elle seule (plusieurs
      // responsables peuvent être ajoutés au même projet dans la même transaction)
      const cle =
        l.operation === 'MODIFICATION'
          ? `${l.date_modification.toISOString()}|${l.entite}|${l.entite_id}|${l.auteur_id ?? ''}`
          : `ligne|${l.id}`;
      const groupe = groupes.get(cle);
      if (groupe) groupe.push(l);
      else groupes.set(cle, [l]);
    }

    const { noms: references, auteurs } = await this.references(lignes);
    const nomsObjets = await this.nomsObjets(lignes);
    const budgetVisible = role === 'COORDINATEUR';
    const champsMasques = new Set<string>(budgetVisible ? [] : CHAMPS_HISTORIQUE_BUDGET);

    const resultat: EvenementHistorique[] = [];
    for (const groupe of groupes.values()) {
      const premiere = groupe[0]!;
      if (!(ENTITES_HISTORIQUE as readonly string[]).includes(premiere.entite)) continue;
      const entite = premiere.entite as EntiteHistorique;
      const dictionnaire = CHAMPS_HISTORIQUE[entite];
      const lisible = (champ: string, valeur: unknown): string | null => {
        if (valeur === null || valeur === undefined) return null;
        const texte = typeof valeur === 'string' ? valeur : JSON.stringify(valeur);
        return champ in CHAMPS_REFERENCE ? (references.get(texte) ?? texte) : texte;
      };

      let validation = false;
      const changements: ChangementHistorique[] = [];
      let objet: string | null = null;

      if (premiere.operation === 'MODIFICATION') {
        for (const l of groupe) {
          if (!l.champ) continue;
          if (entite === 'projets' && l.champ === CHAMP_VALIDATION_FICHE) {
            validation = true;
            continue;
          }
          const def = dictionnaire[l.champ];
          if (!def || champsMasques.has(l.champ)) continue;
          changements.push({
            champ: l.champ,
            libelle: def.libelle,
            type: def.type,
            avant: lisible(l.champ, l.ancienne_valeur),
            apres: lisible(l.champ, l.nouvelle_valeur),
          });
        }
        if (!validation && !changements.length) continue;
        if (entite !== 'projets') objet = nomsObjets.get(premiere.entite_id) ?? null;
      } else {
        const valeurs = JSON.parse(
          (premiere.operation === 'CREATION'
            ? premiere.nouvelle_valeur
            : premiere.ancienne_valeur) ?? '{}',
        ) as Objet;
        if (entite === 'projet_responsables') {
          const nom = lisible('utilisateur_id', valeurs.utilisateur_id);
          objet = `${nom ?? 'Utilisateur inconnu'} (${valeurs.principal ? 'principal' : 'co-responsable'})`;
        } else if (entite !== 'projets') {
          objet =
            nomsObjets.get(premiere.entite_id) ??
            (typeof valeurs.libelle === 'string' ? valeurs.libelle : null);
          if (premiere.operation === 'CREATION') {
            for (const [champ, def] of Object.entries(dictionnaire)) {
              if (champ === 'libelle' || champ === 'description') continue;
              const valeur = lisible(champ, valeurs[champ]);
              if (valeur === null) continue;
              changements.push({
                champ,
                libelle: def.libelle,
                type: def.type,
                avant: null,
                apres: valeur,
              });
            }
          }
        }
      }

      resultat.push({
        id: premiere.id.toString(),
        date: premiere.date_modification.toISOString(),
        auteur: (premiere.auteur_id && auteurs.get(premiere.auteur_id)) || null,
        entite,
        operation: premiere.operation,
        objet,
        validation,
        changements,
      });
      if (resultat.length >= LIMITE_EVENEMENTS) break;
    }
    return resultat;
  }

  /** Identifiants cités (clients, utilisateurs, auteurs) → noms lisibles. */
  private async references(lignes: LigneHistorique[]): Promise<{
    noms: Map<string, string>;
    auteurs: Map<string, { id: string; prenom: string; nom: string }>;
  }> {
    const utilisateurs = new Set<string>();
    const clients = new Set<string>();
    const uuid = /^[0-9a-f-]{36}$/i;
    const noter = (champ: string, valeur: unknown) => {
      if (typeof valeur !== 'string' || !uuid.test(valeur)) return;
      const type = CHAMPS_REFERENCE[champ as keyof typeof CHAMPS_REFERENCE];
      if (type === 'client') clients.add(valeur);
      if (type === 'utilisateur') utilisateurs.add(valeur);
    };
    for (const l of lignes) {
      if (l.auteur_id) utilisateurs.add(l.auteur_id);
      if (l.champ) {
        noter(l.champ, l.ancienne_valeur);
        noter(l.champ, l.nouvelle_valeur);
      } else {
        const valeurs = JSON.parse(l.nouvelle_valeur ?? l.ancienne_valeur ?? '{}') as Objet;
        for (const champ of Object.keys(CHAMPS_REFERENCE)) noter(champ, valeurs[champ]);
      }
    }
    const [us, cs] = await Promise.all([
      this.prisma.utilisateur.findMany({
        where: { id: { in: [...utilisateurs] } },
        select: { id: true, prenom: true, nom: true },
      }),
      this.prisma.client.findMany({
        where: { id: { in: [...clients] } },
        select: { id: true, nom: true },
      }),
    ]);
    const noms = new Map<string, string>();
    for (const u of us) noms.set(u.id, `${u.prenom} ${u.nom.toUpperCase()}`);
    for (const c of cs) noms.set(c.id, c.nom);
    return { noms, auteurs: new Map(us.map((u) => [u.id, u])) };
  }

  /** Libellé actuel des jalons, risques, blocages et actions cités. */
  private async nomsObjets(lignes: LigneHistorique[]): Promise<Map<string, string>> {
    const ids = (entite: string) => [
      ...new Set(lignes.filter((l) => l.entite === entite).map((l) => l.entite_id)),
    ];
    const [jalons, risques, blocages, actions] = await Promise.all([
      this.prisma.jalon.findMany({
        where: { id: { in: ids('jalons') } },
        select: { id: true, libelle: true },
      }),
      this.prisma.risque.findMany({
        where: { id: { in: ids('risques') } },
        select: { id: true, libelle: true },
      }),
      this.prisma.blocage.findMany({
        where: { id: { in: ids('blocages') } },
        select: { id: true, libelle: true },
      }),
      this.prisma.action.findMany({
        where: { id: { in: ids('actions') } },
        select: { id: true, libelle: true },
      }),
    ]);
    return new Map([...jalons, ...risques, ...blocages, ...actions].map((o) => [o.id, o.libelle]));
  }

  /** Avancement réunion après réunion (snapshots), puis la valeur d'aujourd'hui. */
  private async courbe(projet: {
    id: string;
    avancement: number;
    meteo: PointAvancement['meteo'];
  }): Promise<PointAvancement[]> {
    const snapshots = await this.prisma.snapshotProjet.findMany({
      where: { projetId: projet.id, reunion: { statut: 'CLOTUREE' } },
      include: { reunion: { select: { numero: true, date: true } } },
      orderBy: { reunion: { date: 'asc' } },
    });
    return [
      ...snapshots.map((s) => ({
        libelle: `Réunion n° ${s.reunion.numero}`,
        date: s.reunion.date.toISOString(),
        avancement: s.avancement,
        meteo: s.meteo,
      })),
      {
        libelle: 'Aujourd’hui',
        date: this.horloge.maintenant().toISOString(),
        avancement: projet.avancement,
        meteo: projet.meteo,
      },
    ];
  }
}
