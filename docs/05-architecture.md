# 05 — Architecture

Objectif : une application **modulaire et évolutive**. On doit pouvoir ajouter un domaine (par exemple la gestion des congés de l'équipe), un canal de notification (WhatsApp) ou une intégration (signature OSIGN) sans réécrire l'existant.

Trois principes :
1. **Un domaine = un module**, côté API comme côté web.
2. **Les modules se parlent par contrats et par événements**, jamais par accès direct aux tables des autres.
3. **Ce qui varie est derrière une interface** : canaux de notification, stockage des fichiers, générateur de PDF.

---

## Structure du dépôt

```
pilot-dpi/
├── CLAUDE.md
├── README.md
├── docs/                         spécifications (ce dossier)
├── apps/
│   ├── api/                      NestJS
│   │   ├── prisma/               schema.prisma + migrations
│   │   ├── prisma.config.ts
│   │   └── src/
│   │       ├── main.ts
│   │       ├── app.module.ts
│   │       ├── config/           lecture et validation (Zod) des variables d'environnement
│   │       ├── commun/           transverse, sans métier
│   │       │   ├── prisma/       PrismaService, executerEnTantQue()
│   │       │   ├── auth/         guards (JwtGuard, RolesGuard), décorateurs @Roles, @UtilisateurCourant
│   │       │   ├── validation/   ZodValidationPipe
│   │       │   ├── erreurs/      filtre d'exceptions, erreurs métier typées
│   │       │   └── temps/        horloge injectable (tests), fuseau Africa/Dakar
│   │       ├── modules/          un dossier par domaine (voir ci-dessous)
│   │       └── generated/prisma/ client Prisma généré (ignoré par Git)
│   └── web/                      React + Vite
│       └── src/
│           ├── main.tsx
│           ├── app/              routeur, layout, fournisseurs (QueryClient, Auth, Thème)
│           ├── design/           tokens.css, thème, polices : le design system
│           ├── components/ui/    composants shadcn/ui (stylés uniquement par les tokens)
│           ├── components/       composants partagés non métier (TableauDonnees, Vide, Erreur…)
│           ├── features/         un dossier par domaine (voir ci-dessous)
│           └── lib/              client HTTP, formats (dates, montants), utilitaires
├── packages/
│   └── contrats/                 types, énumérations et schémas Zod partagés front/back
│       └── src/
│           ├── enums.ts          ré-exporte les énumérations (mêmes valeurs que Prisma)
│           ├── projets.ts        ProjetResume, ProjetDetail, CreerProjetSchema, MajProjetSchema…
│           ├── reunions.ts
│           ├── …
│           └── index.ts
├── docker/                       Dockerfiles, nginx.conf
├── docker-compose.yml            production (postgres, api, web)
├── docker-compose.dev.yml        développement (postgres, mailpit)
├── .env.example
├── pnpm-workspace.yaml
└── package.json
```

---

## API : modules métier

| Module | Responsabilité | Tables qu'il possède |
|---|---|---|
| `auth` | Connexion, déconnexion, changement de mot de passe, limitation des tentatives | — |
| `utilisateurs` | Comptes, rôles, activation | `utilisateurs` |
| `clients` | Référentiel clients | `clients` |
| `parametres` | Lecture et modification des paramètres, avec un cache | `parametres` |
| `projets` | Projets, responsables, jalons, risques, mise à jour de fiche, règles RG-01 à RG-12 | `projets`, `projet_responsables`, `jalons`, `risques` |
| `blocages` | Blocages et leurs projets | `blocages`, `blocage_projets` |
| `reunions` | Planification, séance, points, décisions, participants, clôture, delta | `reunions`, `participations_reunion`, `points_projet_reunion`, `points_divers`, `snapshots_projet`, `decisions` |
| `actions` | Actions et leur cycle de vie | `actions` |
| `comptes-rendus` | Construction du contenu, rendu HTML et PDF, versions | `comptes_rendus` |
| `alertes` | Calcul horaire et après chaque changement, résolution, ignorer (D76) | `alertes` |
| `notifications` | File, envoi, canaux, gabarits d'e-mails | `notifications` |
| `historique` | Lecture seule, libellés lisibles | `historique` (lecture seule) |
| `import-export` | Lecture et écriture des fichiers Excel, aperçu, confirmation | — (passe par les services des autres modules) |
| `tableau-de-bord` | Agrégats en lecture seule | — (lecture) |

**Règle de possession :** seul le module propriétaire écrit dans ses tables. Les autres passent par son service exporté, ou réagissent à ses événements. Les lectures croisées en lecture seule, comme les agrégats du tableau de bord, sont permises.

Chaque module suit la même forme :

```
modules/projets/
├── projets.module.ts
├── projets.controller.ts         routes HTTP, aucune logique
├── projets.service.ts            logique métier et règles
├── projets.depot.ts              accès Prisma (requêtes), si le service devient gros
├── projets.evenements.ts         noms et charges des événements émis
├── projets.mapper.ts             entité Prisma → contrat (masque le budget selon le rôle)
└── __tests__/
```

## Événements internes

Ils passent par `@nestjs/event-emitter`. Ils servent à **découpler** : le module des réunions ne sait pas qu'un compte rendu ou un e-mail suivra.

| Événement | Émis par | Écouté par |
|---|---|---|
| `reunion.planifiee` | reunions | notifications (invitation ; à nouveau si la date change, D72) |
| `reunion.cloturee` | reunions | comptes-rendus (génère le brouillon), alertes (recalcul) |
| ~~`compte-rendu.diffuse`~~ | comptes-rendus | remplacé par un appel direct au service des notifications, dans la transaction de diffusion (D69) |
| `projet.mis-a-jour` | projets | alertes (recalcul ciblé du projet) |
| `action.creee`, `action.statut-change` | actions | alertes |
| ~~`alerte.critique-creee`~~ | alertes | remplacé par un appel direct à 8 h (D77) |

Les écouteurs ne doivent jamais faire échouer l'émetteur : erreurs capturées et journalisées.

## Points d'extension

```ts
// Canaux de notification — ajouter WhatsApp = une nouvelle classe, rien d'autre
export interface CanalNotification {
  readonly canal: CanalNotificationEnum;      // EMAIL | WHATSAPP | SMS
  envoyer(n: NotificationAEnvoyer): Promise<ResultatEnvoi>;
}
// Fournis via un token d'injection et sélectionnés selon Notification.canal
// Implémenté maintenant : CanalEmail (Nodemailer). Prévu : CanalWhatsApp.

// Stockage des fichiers (PDF des comptes rendus, imports)
export interface StockageFichiers {
  enregistrer(chemin: string, contenu: Buffer): Promise<string>;
  lire(chemin: string): Promise<Buffer>;
}
// Implémenté : StockageDisqueLocal (volume Docker). Prévu si besoin : S3/MinIO.

// Génération de PDF
export interface GenerateurPdf {
  depuisHtml(html: string): Promise<Buffer>;
}
// Implémenté : GenerateurPdfPuppeteer.

// Prévu pour la signature OSIGN (non développé) :
// export interface ServiceSignature { demanderSignature(cr: CompteRendu): Promise<…> }
```

## Contrats partagés (`packages/contrats`)

- Les énumérations reprennent **exactement** les valeurs de Prisma. Un test vérifie que les deux listes sont identiques.
- Chaque route a ses schémas Zod d'entrée (`CreerProjetSchema`) et ses types de sortie (`ProjetDetail`).
- Côté API, `ZodValidationPipe` valide les entrées avec ces schémas. Côté web, React Hook Form utilise les mêmes via `zodResolver`.
- Les libellés d'interface des énumérations y vivent aussi (`LIBELLES_STATUT_PROJET`), pour que le compte rendu PDF et l'écran affichent la même chose.

## Conventions d'API

- Préfixe `/api/v1`. Noms de ressources en français au pluriel : `/projets`, `/reunions/:id/actions`.
- Identifiants dans les URL : `code` pour les projets (`/projets/P002`), `numero` pour les réunions, UUID pour le reste.
- Listes paginées : `?page=1&taille=50` renvoie `{ elements: [...], total, page, taille }`. Tri : `?tri=avancement:desc`.
- Format d'erreur unique :

```json
{
  "statut": 422,
  "code": "REGLE_METIER",
  "regle": "RG-07",
  "message": "Un projet au rouge doit avoir au moins une action ouverte.",
  "details": [{ "champ": "meteo", "message": "…" }]
}
```

- Codes : `400` entrée invalide (Zod) · `401` non connecté · `403` rôle insuffisant · `404` introuvable · `409` conflit (par exemple une réunion déjà en cours) · `422` règle métier.
- Swagger sur `/api/docs`, désactivé en production sauf si `SWAGGER_ACTIF=true`.

## Web : organisation par fonctionnalité

```
features/projets/
├── api.ts                 hooks TanStack Query (useProjets, useProjet, useMajProjet…)
├── pages/                 ListeProjets.tsx, FicheProjet.tsx
├── composants/            CarteProjet, BadgeMeteo, BarreAvancement, PanneauMiseAJour…
└── __tests__/
```

- Chaque page est chargée à la demande (`React.lazy`), pour un premier chargement léger.
- L'état serveur est géré par TanStack Query uniquement : pas de store global pour les données. L'état d'interface reste local, ou dans l'URL pour les filtres.
- Les droits sont lus via un hook `usePeut('modifierProjet', projet)`, qui reprend la matrice de `04-regles-metier.md`. C'est un confort d'affichage : l'API reste juge.
- L'écran de réunion enregistre automatiquement (anti-rebond de 800 ms) et garde une file locale en cas de coupure réseau.

## Sécurité

- Mots de passe hachés en argon2id. JWT signé (secret ≥ 32 caractères), dans un cookie httpOnly.
- Protection CSRF : cookie `SameSite=Lax` et en-tête `X-Requested-With` exigé sur les requêtes qui modifient des données.
- `helmet`, CORS limité à l'URL du web, limitation de débit sur `/auth/connexion`.
- Aucun secret dans le dépôt. Variables listées dans `.env.example`.
- Journaux structurés (JSON) sans données personnelles sensibles (pas de mot de passe, pas de jeton).

## Tests

| Niveau | Outil | Ce qu'on teste |
|---|---|---|
| Unitaires | Vitest | Règles métier (`RG-xx`), calcul des alertes, mappers, formats |
| Intégration API | Vitest + supertest + PostgreSQL de test (Docker) | Routes complètes, droits, trigger d'historique, `cloturer_reunion()`, import du fichier fictif |
| Composants | Vitest + Testing Library | Formulaires, affichage du delta, états vides et d'erreur |
| Bout en bout | Playwright | 3 parcours : mettre à jour sa fiche · tenir une réunion jusqu'à la clôture · envoyer le compte rendu |

Le seed de développement (`pnpm --filter api seed`) crée des données **fictives** réalistes : 15 utilisateurs, 8 clients, 27 projets aux statuts et météos variés, 3 réunions clôturées avec snapshots, pour que le delta et l'historique aient quelque chose à montrer.

## Ajouter un domaine plus tard (procédure)

1. Modifier le schéma Prisma et créer une migration.
2. Ajouter les contrats dans `packages/contrats`.
3. Créer `apps/api/src/modules/<domaine>` selon la forme standard et l'enregistrer dans `app.module.ts`.
4. Créer `apps/web/src/features/<domaine>` et ajouter ses routes.
5. Documenter dans `docs/` et dans `09-decisions.md`.
