# 00 — Vision et contexte

## L'entreprise et le département

ODS est une entreprise sénégalaise de développement logiciel (plateformes web, solutions de signature électronique). Le **DPI** (Département Production & Ingénierie) porte une trentaine de projets clients et internes en parallèle : banques, énergie, administrations, état civil, produits SaaS.

## Comment ça marche aujourd'hui

- **Deux réunions de coordination par mois.** Toute l'équipe est présente. Chaque responsable présente l'avancement de ses projets et leurs blocages.
- **Un fichier Excel partagé** (« Récapitulatif des projets ») : une ligne par projet, avec responsable, dates, avancement, météo, statut, commentaire et budget. Il est mis à jour **pendant** la réunion.
- **Un compte rendu** est envoyé après la réunion. En pratique, c'est le fichier Excel lui-même.

## Les problèmes constatés

Ils viennent de l'analyse du fichier réel de novembre 2026 (27 projets), détaillée dans `annexes/analyse-fiche-coordination.md` :

1. **Les données sont incomplètes.** Aucune date de début ni de fin sur 27 projets, aucun budget, météo renseignée sur 9 projets seulement.
2. **Les données sont incohérentes.** Un projet « Terminé » à 65 %, un projet à 100 % « En cours », un projet au rouge sans responsable ni explication.
3. **Il n'y a pas de mémoire.** Personne ne voit ce qui a changé depuis la dernière réunion. Le recul d'un projet de 99 % à 95 %, ou un projet qui disparaît du suivi, passent inaperçus.
4. **Les décisions se perdent.** Les onglets « Projets en alerte » et « Échéances » sont restés vides : les actions décidées en réunion ne sont écrites nulle part.
5. **La réunion est longue.** Avec 27 projets à environ 5 minutes chacun, le tour de table dure plus de deux heures, surtout pour dicter des chiffres.
6. **Les blocages communs restent invisibles.** Environ la moitié des commentaires parlent de serveurs ou de déploiement, mais on ne le voit qu'en lisant tout le fichier.

## Le sens de la réunion (à respecter)

La réunion sert à **mettre toute l'équipe au même niveau sur tous les projets**. On ne supprime donc pas le tour de table : on le raccourcit. Les chiffres sont saisis avant la réunion et ce qui a changé est mis en évidence, si bien que chacun commente au lieu de dicter. L'objectif est de passer à environ 1 min 30 par projet.

## Ce que fait PILOT DPI

Un système qui fonctionne largement seul, à quatre niveaux :

| Niveau | Ce que le système fait seul |
|---|---|
| **Collecte** | Rappel J-2 à chaque responsable, formulaire pré-rempli avec les valeurs précédentes, relance des retardataires |
| **Contrôle** | Refus des incohérences à la saisie |
| **Détection** | Alertes automatiques : projet stagnant, bloqué en fin de projet, date dépassée, action en retard… |
| **Production** | Photo de chaque projet à la clôture, delta calculé, compte rendu généré et envoyé, tableau de bord à jour |

## Les utilisateurs

| Rôle | Qui | Besoin principal |
|---|---|---|
| **Coordinateur** | Le responsable du DPI ou la personne qui anime la réunion | Animer vite, avoir un compte rendu fiable, voir les projets à risque |
| **Responsable de projet** | Une quinzaine de personnes, certaines avec 4 ou 5 projets | Mettre à jour sa fiche en 2 minutes, savoir ce qu'on attend d'elle |
| **Membre** | Le reste de l'équipe, la direction | Connaître l'état de tous les projets |

## Ce qui fait la valeur de l'outil

1. **Le delta**, ce qui a changé depuis la dernière réunion. C'est ce qu'un tableur ne sait pas faire.
2. **Le compte rendu produit pendant la réunion**, et non rédigé après.
3. **Les actions suivies jusqu'au bout**, avec des relances automatiques.
4. **L'historique complet** de chaque projet.

## Contexte local à prendre en compte

- Connexion parfois lente : l'interface doit rester légère et rapide.
- Usage sur mobile possible pour la mise à jour rapide d'une fiche : écrans responsives.
- Fuseau horaire `Africa/Dakar` (UTC+0), langue française, montants en FCFA.
- Hébergement **interne** obligatoire en production : l'entreprise garde le contrôle des données de ses clients.

## Indicateurs de succès

| Indicateur | Cible |
|---|---|
| Durée de la réunion | −30 % |
| Délai d'envoi du compte rendu | Le jour même |
| Fiches à jour la veille de la réunion | ≥ 80 % |
| Champs clés renseignés (dates, météo, responsable) | ≥ 90 % des projets actifs |
| Dérives détectées avant la réunion | ≥ 2 par mois |
