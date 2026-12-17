/**
 * Données FICTIVES de développement (règle d'or n° 8 : jamais de données réelles).
 *
 *   pnpm --filter api seed                 15 utilisateurs, 8 clients, 28 projets, 3 réunions clôturées + 1 planifiée
 *   pnpm --filter api seed:sans-projets    utilisateurs et clients seulement, pour essayer l'import
 *
 * La base de développement est vidée avant (sauf les paramètres). Refusé en production.
 * Mot de passe de tous les comptes : voir MOT_DE_PASSE_DEV ci-dessous.
 */
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { chargerEnv } from '../src/config/charger-env.js';
import {
  type Client,
  type Meteo,
  Prisma,
  PrismaClient,
  type Priorite,
  type Projet,
  type StatutProjet,
  type Utilisateur,
} from '../src/generated/prisma/client.js';

chargerEnv();
// Interdit en production, sauf sur l'environnement de test Render (DONNEES_FICTIVES=true, D85)
if (process.env.NODE_ENV === 'production' && process.env.DONNEES_FICTIVES !== 'true') {
  throw new Error('Le seed fictif est interdit en production.');
}

export const MOT_DE_PASSE_DEV = 'Pilot-Dpi-2026';
// Sur un environnement exposé (Render), un mot de passe propre à l'environnement
const MOT_DE_PASSE = process.env.SEED_MOT_DE_PASSE || MOT_DE_PASSE_DEV;
const SANS_PROJETS = process.argv.includes('--sans-projets');
// Ne fait rien si la base contient déjà des utilisateurs (démarrage du service de test)
const SI_VIDE = process.argv.includes('--si-vide');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// Responsables du fichier d'import fictif, sauf Ndeye GAYE et Babacar NIANG : l'import
// proposera de les associer à un compte existant ou de créer leur compte.
const UTILISATEURS: [string, string, 'COORDINATEUR' | 'RESPONSABLE' | 'MEMBRE'][] = [
  ['Mariama', 'Diouf', 'COORDINATEUR'],
  ['Awa', 'Diallo', 'RESPONSABLE'],
  ['Moussa', 'Sarr', 'RESPONSABLE'],
  ['Fatou', 'Ndoye', 'RESPONSABLE'],
  ['Ibou', 'Kane', 'RESPONSABLE'],
  ['Aminata', 'Ba', 'RESPONSABLE'],
  ['Ousmane', 'Fall', 'RESPONSABLE'],
  ['Coumba', 'Seck', 'RESPONSABLE'],
  ['Lamine', 'Diop', 'RESPONSABLE'],
  ['Pape', 'Mbaye', 'RESPONSABLE'],
  ['Rokhaya', 'Sow', 'RESPONSABLE'],
  ['Modou', 'Cisse', 'RESPONSABLE'],
  ['Astou', 'Faye', 'RESPONSABLE'],
  ['Mame', 'Thiam', 'RESPONSABLE'],
  ['Khady', 'Ndiaye', 'MEMBRE'],
];

const CLIENTS: [string, string, string][] = [
  ['Banque Alpha (fictive)', 'BQA', 'Banque'],
  ['Énergie Bêta (fictive)', 'ENB', 'Énergie'],
  ['Agence Gamma (fictive)', 'AGG', 'Administration'],
  ['Assurances Delta (fictive)', 'ASD', 'Assurance'],
  ['Commerce Epsilon (fictif)', 'CME', 'Commerce'],
  ['Chambre Zêta (fictive)', 'CHZ', 'Administration'],
  ['Registre Êta (fictif)', 'RGE', 'Administration'],
  ['ODS', 'ODS', 'Interne'],
];

const NOMS_PROJETS = [
  'Portail Clients Alpha',
  'Signature Énergie',
  'Application mobile Agence',
  'Plateforme SaaS Signature',
  'Portail Delta',
  'Registre en ligne',
  'Portail Emploi Gamma',
  'Vérification d’identité',
  'Archivage numérique',
  'Plateforme Tiers-Payant',
  'Textes réglementaires',
  'Facturation électronique',
  'Orbis Entreprises',
  'Communauté Générique',
  'Survol des flux',
  'Assurance en ligne',
  'Orbis Connect',
  'Coffre-fort électronique',
  'Référentiel des tiers',
  'Commerce Epsilon B2B',
  'Chambre Zêta Services',
  'Refonte Gestion interne',
  'Registre unique Êta',
  'Maintenance Gestion',
  'Signature SaaS V2',
  'Outil de tests',
  'Outil de blocs',
];

/** Générateur pseudo-aléatoire déterministe : même seed, mêmes données. */
function aleatoire(graine: number) {
  let etat = graine;
  return () => {
    etat = (etat * 1_103_515_245 + 12_345) % 2_147_483_648;
    return etat / 2_147_483_648;
  };
}
const hasard = aleatoire(2026);
const choisir = <T>(liste: readonly T[]): T => liste[Math.floor(hasard() * liste.length)]!;
const jour = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const decalerJours = (date: Date, jours: number) => new Date(date.getTime() + jours * 86_400_000);

async function viderBase(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('parametres', '_prisma_migrations')`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
  await prisma.$queryRaw`SELECT setval('seq_code_projet', 1, false)`;
}

/** Écrit comme l'application : transaction + auteur pour le trigger d'historique. */
function enTantQue<T>(auteurId: string, travail: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.utilisateur_id', ${auteurId}, true)`;
    return travail(tx);
  });
}

async function main(): Promise<void> {
  if (SI_VIDE && (await prisma.utilisateur.count()) > 0) {
    console.log('Base déjà remplie : seed ignoré.');
    return;
  }
  await viderBase();
  const empreinte = await hash(MOT_DE_PASSE);

  const utilisateurs: Utilisateur[] = [];
  for (const [prenom, nom, role] of UTILISATEURS) {
    utilisateurs.push(
      await prisma.utilisateur.create({
        data: {
          prenom,
          nom,
          role,
          email: `${prenom}.${nom}@pilot-dpi.test`.toLowerCase(),
          motDePasseHash: empreinte,
          doitChangerMotDePasse: false,
        },
      }),
    );
  }
  const coordinateur = utilisateurs[0]!;
  const responsables = utilisateurs.filter((u) => u.role === 'RESPONSABLE');
  const clients: Client[] = [];
  for (const [nom, sigle, secteur] of CLIENTS) {
    clients.push(await prisma.client.create({ data: { nom, sigle, secteur } }));
  }
  console.log(`✓ ${utilisateurs.length} utilisateurs, ${clients.length} clients`);

  if (SANS_PROJETS) {
    console.log(
      '✓ Sans projets : importez docs/annexes/exemple-import-fictif.xlsx depuis l’application.',
    );
    return;
  }

  // --- 27 projets ---------------------------------------------------------------
  const statuts: StatutProjet[] = [
    ...Array<StatutProjet>(16).fill('EN_COURS'),
    ...Array<StatutProjet>(4).fill('EN_MAINTENANCE'),
    ...Array<StatutProjet>(3).fill('NON_DEMARRE'),
    ...Array<StatutProjet>(2).fill('SUSPENDU'),
    ...Array<StatutProjet>(2).fill('TERMINE'),
  ];
  const projets = await enTantQue(coordinateur.id, async (tx) => {
    const crees: Projet[] = [];
    for (const [i, nom] of NOMS_PROJETS.entries()) {
      const statut = statuts[i]!;
      const debut = decalerJours(jour('2026-01-05'), Math.floor(hasard() * 240));
      const avancement =
        statut === 'TERMINE' || statut === 'EN_MAINTENANCE'
          ? 100
          : statut === 'NON_DEMARRE'
            ? 0
            : 10 + Math.floor(hasard() * 75);
      const actif = statut === 'EN_COURS' || statut === 'EN_MAINTENANCE';
      const budget = 5_000_000 + Math.floor(hasard() * 40) * 1_000_000;
      const [{ code }] = await tx.$queryRaw<
        [{ code: string }]
      >`SELECT prochain_code_projet() AS code`;
      const principal = responsables[i % responsables.length]!;
      const co = i % 5 === 0 ? responsables[(i + 3) % responsables.length]! : null;
      crees.push(
        await tx.projet.create({
          data: {
            code,
            nom,
            statut,
            avancement,
            clientId: clients[i % clients.length]!.id,
            meteo: actif ? 'VERT' : null,
            priorite: choisir<Priorite>(['HAUTE', 'MOYENNE', 'MOYENNE', 'BASSE']),
            dateDebut: debut,
            dateFinPrevue: decalerJours(debut, 90 + Math.floor(hasard() * 270)),
            dateFinReelle: statut === 'TERMINE' ? decalerJours(debut, 200) : null,
            budgetPrevu: new Prisma.Decimal(budget),
            budgetConsomme: new Prisma.Decimal(
              Math.round((budget * avancement) / 100 / 1000) * 1000,
            ),
            faitMarquant: actif ? 'Point d’avancement régulier.' : null,
            responsables: {
              create: [
                { utilisateurId: principal.id, principal: true },
                ...(co ? [{ utilisateurId: co.id, principal: false }] : []),
              ],
            },
          },
        }),
      );
    }
    return crees;
  });
  console.log(`✓ ${projets.length} projets (P001 à P${String(projets.length).padStart(3, '0')})`);

  // --- 3 réunions clôturées, avec des évolutions entre chacune ------------------
  const dates = ['2026-11-05', '2026-11-19', '2026-12-03'];
  let precedenteId: string | null = null;
  for (const [n, date] of dates.entries()) {
    const reunion: { id: string } = await prisma.reunion.create({
      data: {
        titre: `Réunion de coordination DPI n° ${n + 1}`,
        date: new Date(`${date}T10:00:00.000Z`),
        lieu: 'Salle de réunion DPI',
        statut: 'EN_COURS',
        animateurId: coordinateur.id,
        reunionPrecedenteId: precedenteId,
        ouverteAt: new Date(`${date}T10:00:00.000Z`),
        participations: {
          create: utilisateurs.map((u, i) => ({
            utilisateurId: u.id,
            presence: i % 7 === 6 ? 'EXCUSE' : 'PRESENT',
          })),
        },
      },
    });
    // Points de séance : chaque projet a été passé en revue
    await prisma.pointProjetReunion.createMany({
      data: projets.map((p, i) => ({
        reunionId: reunion.id,
        projetId: p.id,
        ordre: i + 1,
        traite: true,
        pointsAbordes: i % 4 === 0 ? 'Point d’avancement, rien de bloquant.' : null,
      })),
    });
    await prisma.decision.create({
      data: {
        reunionId: reunion.id,
        projetId: projets[1]!.id,
        libelle: `Suivi hebdomadaire du déploiement (réunion n° ${n + 1})`,
      },
    });
    await prisma.$queryRaw`SELECT cloturer_reunion(${reunion.id}::uuid)`;
    precedenteId = reunion.id;
    const clotureeAt = new Date(`${date}T12:00:00.000Z`);
    await prisma.reunion.update({ where: { id: reunion.id }, data: { clotureeAt } });
    await prisma.snapshotProjet.updateMany({
      where: { reunionId: reunion.id },
      data: { capturedAt: clotureeAt },
    });

    // Entre deux réunions, les responsables font avancer leurs projets
    for (const projet of projets.filter((p) => p.statut === 'EN_COURS')) {
      const principal = await prisma.projetResponsable.findFirstOrThrow({
        where: { projetId: projet.id, principal: true },
      });
      const actuel = await prisma.projet.findUniqueOrThrow({ where: { id: projet.id } });
      const pas = Math.floor(hasard() * 12) - 2; // parfois un recul
      const avancement = Math.max(0, Math.min(99, actuel.avancement + pas));
      const misAJour = hasard() > 0.3; // ~70 % des fiches à jour
      await enTantQue(principal.utilisateurId, (tx) =>
        tx.projet.update({
          where: { id: projet.id },
          data: {
            avancement,
            derniereMiseAJour: misAJour ? decalerJours(clotureeAt, 9) : actuel.derniereMiseAJour,
          },
        }),
      );
    }
  }
  console.log(`✓ ${dates.length} réunions clôturées avec leurs photos (snapshots)`);

  // --- Quelques projets à l'orange et au rouge, avec leur action (RG-07) ---------
  const enAlerte: [number, Meteo, string, string][] = [
    [
      1,
      'ROUGE',
      'Serveur de production non livré : déploiement bloqué.',
      'Obtenir le serveur de production',
    ],
    [
      6,
      'ORANGE',
      'Validation du circuit en attente côté client.',
      'Relancer le client pour la validation',
    ],
    [11, 'ORANGE', 'Recette décalée d’une semaine.', 'Replanifier la recette'],
    [12, 'ROUGE', 'Manque de serveurs pour le déploiement.', 'Arbitrer l’allocation des serveurs'],
  ];
  const derniere = await prisma.reunion.findFirstOrThrow({ where: { numero: 3 } });
  for (const [index, meteo, fait, action] of enAlerte) {
    const projet = projets[index]!;
    const principal = await prisma.projetResponsable.findFirstOrThrow({
      where: { projetId: projet.id, principal: true },
    });
    await enTantQue(coordinateur.id, async (tx) => {
      await tx.action.create({
        data: {
          libelle: action,
          responsableId: principal.utilisateurId,
          echeance: jour('2026-12-24'),
          projetId: projet.id,
          reunionOrigineId: derniere.id,
        },
      });
      await tx.projet.update({ where: { id: projet.id }, data: { meteo, faitMarquant: fait } });
    });
  }
  const blocage = await enTantQue(coordinateur.id, (tx) =>
    tx.blocage.create({
      data: {
        libelle: 'Manque de serveurs de déploiement',
        categorie: 'INFRASTRUCTURE',
        transverse: true,
        projets: { create: [{ projetId: projets[1]!.id }, { projetId: projets[12]!.id }] },
      },
    }),
  );
  await enTantQue(coordinateur.id, (tx) =>
    tx.jalon.createMany({
      data: [
        {
          projetId: projets[0]!.id,
          libelle: 'Recette utilisateur',
          dateFinPrevue: jour('2027-01-15'),
          ordre: 1,
        },
        {
          projetId: projets[0]!.id,
          libelle: 'Mise en production',
          dateFinPrevue: jour('2027-02-01'),
          ordre: 2,
        },
      ],
    }),
  );
  await enTantQue(coordinateur.id, (tx) =>
    tx.risque.create({
      data: {
        projetId: projets[0]!.id,
        libelle: 'Disponibilité des testeurs côté client',
        niveau: 'MOYEN',
      },
    }),
  );
  console.log(`✓ 4 projets à l’orange ou au rouge, 1 blocage transverse (${blocage.libelle})`);

  // --- Actions de la réunion n° 3 : une faite, une en retard ---------------------
  await enTantQue(coordinateur.id, async (tx) => {
    await tx.action.create({
      data: {
        libelle: 'Envoyer le planning de recette au client',
        responsableId: responsables[0]!.id,
        echeance: jour('2026-12-10'),
        statut: 'FAITE',
        dateRealisation: new Date('2026-12-09T15:00:00.000Z'),
        projetId: projets[0]!.id,
        reunionOrigineId: derniere.id,
      },
    });
    await tx.action.create({
      data: {
        libelle: 'Faire signer le bon de commande des licences',
        responsableId: responsables[2]!.id,
        echeance: jour('2026-12-12'),
        projetId: projets[2]!.id,
        reunionOrigineId: derniere.id,
      },
    });
  });

  // --- Un projet apparu depuis la réunion n° 3 : « Nouveau » à la prochaine ------
  await enTantQue(coordinateur.id, async (tx) => {
    const [{ code }] = await tx.$queryRaw<
      [{ code: string }]
    >`SELECT prochain_code_projet() AS code`;
    await tx.projet.create({
      data: {
        code,
        nom: 'Portail Citoyen',
        statut: 'NON_DEMARRE',
        avancement: 0,
        clientId: clients[2]!.id,
        dateDebut: jour('2027-01-05'),
        dateFinPrevue: jour('2027-06-30'),
        responsables: { create: [{ utilisateurId: responsables[1]!.id, principal: true }] },
      },
    });
    console.log(`✓ ${code} Portail Citoyen, créé depuis la dernière réunion`);
  });

  // --- Prochaine réunion, planifiée ----------------------------------------------
  const prochaine = await prisma.reunion.create({
    data: {
      titre: 'Réunion de coordination DPI n° 4',
      date: new Date('2026-12-17T10:00:00.000Z'),
      lieu: 'Salle de réunion DPI',
      animateurId: coordinateur.id,
      participations: { create: utilisateurs.map((u) => ({ utilisateurId: u.id })) },
    },
  });
  console.log(`✓ Réunion n° ${prochaine.numero} planifiée le 17 déc. 2026, prête à ouvrir`);
  console.log(
    `\nComptes : prenom.nom@pilot-dpi.test — mot de passe : ${
      process.env.SEED_MOT_DE_PASSE ? 'celui de SEED_MOT_DE_PASSE' : MOT_DE_PASSE_DEV
    }`,
  );
  console.log('Coordinateur : mariama.diouf@pilot-dpi.test');
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
