# PILOT DPI — Instructions pour Claude Code

Application web interne d'ODS (Sénégal) pour piloter les projets du Département Production & Ingénierie (DPI) et tenir les réunions de coordination bimensuelles. Elle remplace un fichier Excel partagé, mis à jour en séance, et un compte rendu rédigé à la main.

Porteur du projet : Bachir Sylla (développeur, DPI). Langue du projet : **français** (interface, code métier, documentation, messages de commit).

---

## Avant de coder

1. Lis ce fichier en entier.
2. Lis la spécification de l'étape en cours dans `docs/07-feuille-de-route.md` et les documents qu'elle cite.
3. Ne commence jamais une étape sans que la précédente respecte sa « définition de terminé ».
4. En cas de doute sur une règle métier, **demande à Bachir** plutôt que d'inventer. Les documents dans `docs/` font foi.

## Où trouver quoi

| Document | Contenu |
|---|---|
| `docs/00-vision-et-contexte.md` | Le problème, les utilisateurs, ce qui fait la valeur de l'outil |
| `docs/01-fonctionnalites.md` | Les 10 fonctionnalités, user stories et critères d'acceptation |
| `docs/02-ecrans-et-parcours.md` | Les 9 écrans, leur contenu, le parcours d'une réunion |
| `docs/03-modele-de-donnees.md` | Explication des 20 tables, delta, historique |
| `apps/api/prisma/schema.prisma` | **Schéma de référence** (Prisma 7, validé) |
| `apps/api/prisma/migrations/*_contraintes_et_historique/` | CHECK, trigger d'historique, clôture de réunion, vue delta (testé sur PostgreSQL 16) |
| `docs/04-regles-metier.md` | Règles de cohérence, droits par rôle, calcul des alertes, import Excel |
| `docs/05-architecture.md` | Architecture modulaire, structure du dépôt, conventions d'API |
| `docs/06-design-ux.md` | Principes UX, contrat de tokens et règles d'usage |
| `docs/design/` | **Design livré** : direction visuelle, `tokens.css` définitif, maquettes et captures (lire `docs/design/README.md`) |
| `docs/07-feuille-de-route.md` | Étapes 0 à 6, avec la définition de terminé de chacune |
| `docs/08-deploiement.md` | Environnements de test et de production |
| `docs/09-decisions.md` | Journal des décisions et leurs raisons |
| `docs/annexes/` | Analyse du fichier Excel actuel, fichier d'import fictif, page du modèle de données |

## Stack

### Choix structurants (à garder — ne pas changer sans accord de Bachir)

- **Hébergement** : auto-hébergé sous **Docker Compose** sur une VM interne ODS (postgres, api, web/nginx)
- **Backend** : **NestJS** + **PostgreSQL**
- **Accès aux données** : **Prisma** (schéma de référence `apps/api/prisma/schema.prisma`)
- **Historique** : tenu par un **trigger PostgreSQL**, jamais par l'application
- **Frontend** : **SPA React** (pas de rendu côté serveur)
- **Monorepo** : `apps/api`, `apps/web`, `packages/contrats`, avec des **contrats partagés** (types, énumérations, validations) entre front et back
- **UI** : **Tailwind CSS + shadcn/ui** (composants copiés dans le projet, stylés uniquement par les tokens)
- **Authentification interne** : e-mail + mot de passe, 3 rôles `COORDINATEUR`, `RESPONSABLE`, `MEMBRE`, sans fournisseur d'identité externe

### Le reste : au choix de Claude, selon les bonnes pratiques

Bibliothèques et outils (validation, tests, PDF, e-mail, Excel, tâches planifiées, graphiques, lint…) sont choisis selon les bonnes pratiques du moment. Chaque choix ou changement est **tracé dans `docs/09-decisions.md`**, dans le même commit. Exigences à respecter :

- **TypeScript strict** partout, pas de `any` non justifié
- **Aucun service externe en production** : tout tourne sur la VM ODS (pas de SaaS, de télémétrie ni d'API tierce)
- **Léger** : peu de dépendances, bien maintenues ; préférer ce que le framework fournit déjà
- **Testable** : chaque bibliothèque peut être remplacée ou simulée dans les tests
- **Sécurisé** : versions maintenues, mots de passe hachés (argon2id), secrets hors du dépôt

Choix en vigueur (détail et raisons dans `docs/09-decisions.md`) : pnpm 11 · Node 24 LTS fourni par `devEngines` · TypeScript 6 · NestJS 12 (ESM) · Prisma 7 (`prisma-client`, `@prisma/adapter-pg`) · Zod · JWT en cookie httpOnly · `@nestjs/schedule`, `@nestjs/event-emitter`, `@nestjs/swagger` · Nodemailer · Puppeteer · exceljs · Vite, React Router, TanStack Query, React Hook Form · Recharts, lucide-react · Vitest, Testing Library, supertest, Playwright · ESLint, Prettier, Husky + lint-staged.

## Règles d'or

1. **Le métier en français, la technique en anglais.** Modèles, champs, services, routes, composants métier : en français sans accents (`Projet`, `cloturerReunion`, `/api/v1/projets`, `FicheProjet.tsx`). Mots techniques du framework inchangés (`Controller`, `Module`, `useQuery`, `dto`).
2. **Une seule source de vérité par sujet.** Schéma de base → `apps/api/prisma/schema.prisma`. Contrats d'API, énumérations, validations → `packages/contrats`. Jamais de type dupliqué à la main entre front et back.
3. **Modules indépendants.** Chaque domaine est un module Nest et un dossier `features/` côté web. Un module ne modifie jamais les tables d'un autre : il passe par son service public ou émet un événement (voir `docs/05-architecture.md`).
4. **La base garde les règles.** Les contraintes de la migration `contraintes_et_historique` ne sont ni retirées ni contournées. L'application ne remplit **jamais** la table `historique` elle-même : c'est le trigger.
5. **Toute écriture métier passe par `executerEnTantQue(utilisateurId, tx => …)`** qui ouvre une transaction et positionne `app.utilisateur_id` pour le trigger d'historique.
6. **Jamais de couleur, taille ou police en dur dans les composants.** Tout passe par les tokens CSS du design system (`apps/web/src/design/tokens.css`, copie de `docs/design/tokens.css`). Réutiliser les composants signature (`components/signature/`). `--meteo-x` sert aux pictogrammes, jamais au texte (`--meteo-x-texte`) ; l'orange ODS est réservé au logo.
7. **Rien hors périmètre** (voir plus bas), même si c'est « rapide à ajouter ».
8. **Données fictives uniquement** hors de la production. Le fichier Excel réel n'entre jamais dans le dépôt (dossier `donnees-reelles/` ignoré par Git).
9. **Tests avec chaque fonctionnalité.** Une règle métier sans test n'est pas terminée.
10. **Mettre à jour la doc** quand une décision change : `docs/09-decisions.md` + le document concerné, dans le même commit.

## Hors périmètre (ne pas développer)

Gestion de tickets ou de sprints, saisie de temps détaillée, facturation, accès pour les clients externes, application mobile native, signature électronique OSIGN du compte rendu, notifications WhatsApp/SMS.
Les deux derniers points sont **prévus** : l'architecture les rend faciles à ajouter (statut `VALIDE` du compte rendu, canaux de notification interchangeables), mais on ne les code pas maintenant.

## Commandes

Prérequis : pnpm 11 et Docker Desktop. Node 24 est fourni par pnpm (`devEngines`).

```bash
pnpm install                                     # dépendances de tout le monorepo
cp .env.example .env                             # puis compléter (JWT_SECRET…)
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL 16 (port 5433) + Mailpit (http://localhost:8025)
pnpm dev                                         # contrats (watch) + api (http://localhost:3000/api/v1) + web (http://localhost:5173)
pnpm build                                       # build de contrats, api et web
pnpm test                                        # tous les tests (Vitest)
pnpm lint                                        # ESLint + vérification Prettier
pnpm lint:fix                                    # corrige ce qui peut l'être
pnpm typecheck                                   # tsc --noEmit sur chaque paquet
pnpm --filter api test                           # tests d'un seul paquet (api, web, @pilot-dpi/contrats)

pnpm --filter api prisma:migrate                 # migrations (base de développement)
pnpm --filter api seed                           # données fictives complètes (27 projets, 3 réunions, historique)
pnpm --filter api seed:sans-projets              # utilisateurs et clients seulement, pour essayer l'import
pnpm --filter api test:unitaires                 # tests de l'API sans base
docker compose up -d                             # stack complète, comme en production (étape 6)
```

Un hook Husky lance lint-staged (ESLint + Prettier sur les fichiers modifiés) à chaque commit.
`packages/contrats` est compilé dans `dist/` : `pnpm dev`, `pnpm test` et `pnpm build` le font d'abord.
Les tests d'intégration de l'API utilisent la base `pilot_dpi_test`, créée et migrée automatiquement (PostgreSQL de développement lancé).
Comptes du seed (fictifs) : `mariama.diouf@pilot-dpi.test` (coordinatrice), `awa.diallo@pilot-dpi.test` (responsable)… mot de passe `Pilot-Dpi-2026`.
`SERVIR_WEB=true` fait servir le build du web par l'API (test Render uniquement).

## Conventions de code

- TypeScript `strict: true`, pas de `any` (sauf justification en commentaire).
- API REST sous `/api/v1`. Réponses d'erreur au format unique défini dans `docs/05-architecture.md`.
- Dates : stockées en UTC, affichées en `Africa/Dakar` (UTC+0), format français (`15 déc. 2026`).
- Montants : FCFA, entiers, affichés `25 000 000 FCFA`.
- Commits : en français, format Conventional Commits (`feat(projets): ajout de la fiche projet`).
- Une branche par étape (`etape-1-socle`), fusionnée quand la définition de terminé est respectée.

## État d'avancement

- [x] Cadrage, décisions, modèle de données (validé par le moteur Prisma, SQL testé sur PostgreSQL 16)
- [x] Étape 0 — Préparation du dépôt
- [x] Étape 1 — Socle (fusionnée le 16/12/2026)
- [x] Étape 2 — Mise à jour & historique (fusionnée le 16/12/2026)
- [x] Étape 3 — Réunions (fusionnée le 16/12/2026)
- [x] Étape 4 — Compte rendu & notifications (fusionnée le 16/12/2026)
- [x] Étape 5 — Tableau de bord & alertes (fusionnée le 17/12/2026)
- [x] Design visuel (fusionné le 16/12/2026)
- [ ] Étape 6 — Test réel & passation  ← **en cours** (branche `etape-6-test-et-passation`)

Coche les étapes au fur et à mesure.
