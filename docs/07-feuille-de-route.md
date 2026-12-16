# 07 — Feuille de route

Les durées sont indicatives (travail à temps partiel). Une étape est terminée quand **toute** sa définition de terminé est respectée. Chaque étape a sa branche (`etape-N-nom`) et se termine par une démonstration à Bachir.

**Définition de terminé commune à toutes les étapes**
- `pnpm lint` et `pnpm test` passent sans erreur
- Les règles métier de l'étape ont leurs tests (identifiants `RG-xx` cités)
- La documentation de `docs/` est à jour si quelque chose a changé
- La case de l'étape est cochée dans `CLAUDE.md`

---

## Étape 0 — Préparation du dépôt (≈ 1 semaine)

- Initialiser Git, `.gitignore` (dont `donnees-reelles/`, `.env`, `generated/`), le monorepo pnpm (`apps/api`, `apps/web`, `packages/contrats`)
- Créer l'API NestJS et le web React + Vite en TypeScript strict
- ESLint, Prettier, Husky + lint-staged
- `docker-compose.dev.yml` : PostgreSQL 16 et Mailpit (pour voir les e-mails en développement)
- `.env.example` complet
- Scripts racine : `dev`, `build`, `test`, `lint`
- Compléter la section « Commandes » de `CLAUDE.md`

**Terminé quand** : `pnpm dev` lance l'API (qui répond sur `/api/v1/sante`) et le web (page d'accueil vide), et `docker compose -f docker-compose.dev.yml up` lance PostgreSQL et Mailpit.

## Étape 1 — Socle (≈ 2 semaines)

- Déplacer `docs/modele/*` vers `apps/api/prisma/` et `apps/api/`, puis lancer les migrations (`init` puis `contraintes_et_historique`)
- `PrismaService`, `executerEnTantQue()`, `ZodValidationPipe`, filtre d'erreurs, configuration validée par Zod
- `packages/contrats` : énumérations, plus un test d'égalité avec Prisma
- Modules `auth`, `utilisateurs`, `clients`, `parametres`
- Module `projets` en lecture (liste, filtres, détail) et création par le C
- Module `import-export` : import avec aperçu et confirmation, testé avec `exemple-import-fictif.xlsx`
- Seed de développement fictif
- Web : layout, navigation, connexion, changement de mot de passe, liste des projets, fiche projet en lecture seule, page d'import
- `tokens.css` provisoire selon le contrat de `06-design-ux.md`

**Terminé quand** : le C se connecte, importe le fichier fictif, voit les 27 projets et les anomalies signalées. Un R se connecte et voit la liste sans le budget. Le test de RG-12 passe côté API.

## Étape 2 — Mise à jour et historique (≈ 2 semaines)

- Mise à jour de fiche par le R : panneau, valeurs de la dernière réunion, « Rien de nouveau »
- Règles RG-01 à RG-12 côté API, messages clairs côté web
- Jalons, risques, blocages (dont les blocages transverses)
- Gestion des responsables d'un projet par le C
- Onglet « Historique » : chronologie lisible et graphique d'avancement
- Test d'intégration : une modification via l'API produit l'historique avec le bon auteur

**Terminé quand** : un R met à jour sa fiche sur mobile en moins de 2 minutes ; un passage au rouge sans action est refusé avec un message clair ; l'historique affiche « Avancement : 80 % → 98 % · Prénom NOM · il y a 5 min ».

## Étape 3 — Réunions (≈ 2 à 3 semaines)

- Planification, participants, ouverture (RG-20, RG-21)
- Écran de réunion : liste ordonnée (RG-22), delta depuis `v_delta_projets`, saisie des points, décisions et actions, case « traité », progression, blocages transverses, points divers, raccourcis clavier, mode plein écran, enregistrement automatique avec file hors ligne
- Actions de la réunion précédente en tête (RG-26)
- Clôture (RG-23, RG-24), réunion en lecture seule ensuite (RG-25)
- Module `actions` et écran « Mes actions »

**Terminé quand** : une réunion complète se tient avec les données fictives (ouverture, 27 projets passés en revue, décisions, actions, clôture). La réunion suivante affiche correctement les nouveaux projets, les passages au rouge et les reculs.

## Étape Design (en parallèle des étapes 2 et 3)

Produite à part (voir `06-design-ux.md`). Livrée dans `docs/design/`, puis intégrée : remplacement de `tokens.css` et ajustement des 4 écrans clés selon les maquettes.

## Étape 4 — Compte rendu et notifications (≈ 1 à 2 semaines)

- Module `comptes-rendus` : génération à l'événement `reunion.cloturee`, contenu JSON (F4), édition, rendu HTML, PDF (Puppeteer), versions
- Module `notifications` : file, tâche d'envoi, tentatives, `CanalEmail`, gabarits d'e-mails
- Invitations, rappels J-2, relances d'actions, envoi du compte rendu (section 5 de `04-regles-metier.md`)
- Administration : file des notifications et bouton « Réessayer »

**Terminé quand** : à la clôture, le brouillon de compte rendu apparaît ; le C le corrige et l'envoie ; tous les participants le reçoivent dans Mailpit avec le PDF joint. Les rappels J-2 partent avec un seul e-mail par personne.

> **C'est la première version utilisable en vrai.**

## Étape 5 — Tableau de bord et alertes (≈ 1 semaine)

- Module `alertes` : les 7 types, tâche horaire, résolution automatique, « ignorer avec motif »
- Tableau de bord complet (F6), avec des chiffres cliquables vers des listes filtrées
- Export Excel au format de colonnes actuel

**Terminé quand** : avec les données fictives, chaque type d'alerte est déclenché par un test, puis résolu automatiquement quand sa condition disparaît.

## Étape 6 — Test réel et passation (≈ 2 semaines)

- Déploiement en environnement de test (voir `08-deploiement.md`)
- 1 ou 2 vraies réunions tenues dans l'outil, en parallèle du fichier Excel
- Corrections issues des retours
- Dossier de passation : `docker-compose.yml` de production, `.env.example` commenté, README de déploiement, procédure de sauvegarde et de restauration de la base
- Mesure des indicateurs de succès (`00-vision-et-contexte.md`)

**Terminé quand** : le responsable déploie l'application sur la VM interne d'ODS en suivant seulement le README.
