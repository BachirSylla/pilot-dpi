# 03 — Modèle de données

## Fichiers de référence

| Fichier | Rôle | État |
|---|---|---|
| `apps/api/prisma/schema.prisma` | 20 tables, 20 énumérations, 30 relations | Validé par le moteur Prisma 7.10 |
| `apps/api/prisma/migrations/*_init` | Migration générée par Prisma depuis le schéma (dont les 2 index uniques partiels) | Appliquée |
| `apps/api/prisma/migrations/*_contraintes_et_historique` | Ce que Prisma ne sait pas exprimer : CHECK, trigger d'historique, fonction `cloturer_reunion()`, vue `v_delta_projets`, paramètres par défaut | Appliqué et testé sur PostgreSQL 16 |
| `apps/api/prisma.config.ts` | Configuration Prisma 7 (l'URL de la base vient de `DATABASE_URL` du `.env` racine) | — |
| `docs/annexes/modele-de-donnees.html` | Diagramme de classes et dictionnaire, à ouvrir dans un navigateur | Généré depuis le schéma |

**Depuis l'étape 1**, ces fichiers ont quitté `docs/modele/` (D31) : `apps/api/prisma/schema.prisma` est la **seule** source de vérité. Toute modification du modèle passe par une migration Prisma et met à jour ce document.

## Mise en place des migrations

```bash
cd apps/api
npx prisma migrate dev --name init
npx prisma migrate dev --create-only --name contraintes_et_historique
# coller le contenu de contraintes_et_historique.sql dans le migration.sql créé
npx prisma migrate dev
npx prisma generate
```

Notes Prisma 7 :
- Le générateur est `prisma-client`. Le client est généré dans `apps/api/src/generated/prisma` (à ignorer dans Git).
- Le client s'instancie avec l'adaptateur `@prisma/adapter-pg`.
- Les deux index uniques partiels utilisent la fonctionnalité en preview `partialIndexes`, déclarée dans le schéma. Sans elle, Prisma supprimerait ces index à la migration suivante.

## Les 5 domaines

### Référentiels
| Table | Rôle |
|---|---|
| `Utilisateur` | Membres de l'équipe, rôle, mot de passe haché. Jamais supprimés : on les désactive (`actif = false`). |
| `Client` | Les clients (banques, énergie, administrations…) et « ODS » pour les projets internes |
| `Parametre` | Seuils et délais modifiables par le coordinateur (clé/valeur) |

### Projets
| Table | Rôle |
|---|---|
| `Projet` | La fiche, l'équivalent d'une ligne de l'Excel. `derniereMiseAJour` = date de validation de la fiche par le responsable. |
| `ProjetResponsable` | Responsables du projet : un seul principal, des co-responsables possibles |
| `Jalon` | Étapes datées du projet |
| `Risque` | Ce qui pourrait arriver |
| `Blocage` | Ce qui bloque maintenant. `transverse = true` pour un blocage commun à plusieurs projets ou général. |
| `BlocageProjet` | Liaison entre un blocage et les projets qu'il touche |

### Réunions
| Table | Rôle |
|---|---|
| `Reunion` | Une séance. `reunionPrecedenteId` est figé à l'ouverture et sert de référence au delta. |
| `ParticipationReunion` | Présents, absents, excusés |
| `PointProjetReunion` | Notes prises en séance pour un projet : points abordés, blocages évoqués, `traite` |
| `PointDivers` | Sujets hors projet |
| `SnapshotProjet` | Photo de chaque projet à la clôture |
| `Decision` | Décisions, liées ou non à un projet |
| `Action` | Qui fait quoi pour quand. Revient à chaque réunion tant qu'elle n'est pas soldée. |
| `CompteRendu` | Contenu JSON modifiable, PDF, statut et version |

### Automatisation
| Table | Rôle |
|---|---|
| `Alerte` | Calculée par les tâches planifiées. `cle` + index partiel : une seule alerte `ACTIVE` par sujet. `motif`, `ignoreeAt`, `ignoreeParId` quand le coordinateur l'ignore (motif obligatoire, CHECK) ; `critiqueAt` date son passage au niveau critique (D75). |
| `Notification` | File d'envoi : canal, statut, tentatives, erreur |

### Traçabilité
| Table | Rôle |
|---|---|
| `Historique` | Une ligne par champ modifié, écrite **uniquement** par le trigger `fn_historiser()` |

## Le delta

1. À la clôture, l'API appelle `SELECT cloturer_reunion($1)`. Dans une seule transaction, la fonction photographie tous les projets dans `snapshots_projet` et passe la réunion à `CLOTUREE`.
2. La vue `v_delta_projets` compare l'état actuel de chaque projet à la photo de la dernière réunion clôturée. Elle renvoie notamment `nouveau`, `ecart_avancement`, `glissement_jours`, `recul_avancement` et `a_change`.
3. L'écran de réunion lit cette vue, en `$queryRaw` typé ou via une vue déclarée côté Prisma.

Exemple réel obtenu pendant les tests :

| Projet | Avant | Après | Signal |
|---|---|---|---|
| P002 | 80 %, Vert | 98 %, Rouge, fin +31 j | Passé au rouge |
| P013 | 99 % | 95 % | Recul d'avancement |
| P028 | — | 0 % | Nouveau |

## L'historique

- Le trigger `fn_historiser()` est posé sur `projets`, `projet_responsables`, `jalons`, `risques`, `blocages` et `actions`.
- L'auteur est lu dans la variable de session `app.utilisateur_id`. Toute écriture métier passe donc par :

```ts
// apps/api/src/commun/prisma/executer-en-tant-que.ts
export async function executerEnTantQue<T>(
  prisma: PrismaService,
  utilisateurId: string,
  travail: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`;
    return travail(tx);
  });
}
```

- Le `true` limite la variable à la transaction : aucune fuite entre requêtes, même avec un pool de connexions.
- Un test d'intégration doit vérifier qu'une modification faite via l'API produit bien la ligne d'historique avec le bon auteur.

## Champs à ne jamais exposer

- `Utilisateur.motDePasseHash` : jamais renvoyé par l'API, pas même au coordinateur.
- `Projet.budgetPrevu` et `Projet.budgetConsomme` : retirés des réponses pour les rôles `RESPONSABLE` et `MEMBRE`, dans le service et pas seulement à l'affichage.
