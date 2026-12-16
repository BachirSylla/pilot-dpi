# Analyse du fichier de coordination actuel (novembre 2026)

Analyse du fichier « Récapitulatif des projets » partagé après la réunion de coordination de novembre 2026. **Les noms de projets et de personnes sont remplacés par ceux du fichier fictif** `exemple-import-fictif.xlsx`, qui reproduit la structure et les défauts du vrai fichier.

Ce fichier est la **seule trace officielle** de la réunion que l'équipe reçoit.

## Structure du fichier

- 3 onglets : `Récapitulatif`, `Projets en alerte`, `Échéances`.
- `Récapitulatif` : une vue d'ensemble calculée par formules (nombre de projets, avancement moyen, répartition par météo, budget total), puis un tableau d'une ligne par projet à partir de la ligne 15.
- Colonnes : N°, Projet, Responsable, Début, Fin prévue, Avancement (%), Météo, Statut, Commentaire / fait marquant, Budget prévu (FCFA), Consommé (FCFA).
- Listes déroulantes : Météo (Vert, Orange, Rouge) et Statut (Non démarré, En cours, Suspendu, Terminé).

## Chiffres

- **27 projets** : 18 en cours, 6 terminés, 2 non démarrés, 1 suspendu.

| Champ | Rempli |
|---|---|
| Projet, Statut | 27 / 27 |
| Responsable | 26 / 27 |
| Avancement | 19 / 27 |
| Commentaire | 12 / 27 |
| Météo | 9 / 27 |
| Début, Fin prévue | **0 / 27** |
| Budget prévu, Consommé | **0 / 27** |

- Onglets « Projets en alerte » et « Échéances » : vides. Le second ne contient que la ligne d'exemple du modèle.
- Date du point : vide.
- « Avancement moyen » affiché ≈ 87 % : trompeur, car il inclut les projets terminés à 100 % et ignore les 8 avancements vides. La moyenne réelle des projets en cours renseignés est d'environ 82 %.

## Incohérences relevées (à rendre impossibles dans PILOT DPI)

| Constat | Règle qui l'empêche |
|---|---|
| Le seul projet au rouge (SIGNA BANQUE-A, 98 %) n'a ni responsable, ni commentaire, ni ligne dans « Projets en alerte » | RG-05, RG-07, alerte `METEO_SANS_ACTION` |
| Orbis Link : 100 % mais « En cours », commentaire coupé (« déploiement à ») | RG-09 |
| SIGNA SAAS : « Terminé » avec « Problème paiement mobile » et un avancement vide | RG-01, statut `EN_MAINTENANCE` |
| Plusieurs projets « Terminé » encore en maintenance ou en déploiement | Statut `EN_MAINTENANCE` |
| Un projet suspendu à 98 % sans explication | Fait marquant conseillé, historique |
| Numéros en double (22, 23, 24 apparaissent deux fois) | Code attribué par séquence (RG-11) |
| Noms incohérents (« A /B » et « B/A ») | Référentiel des utilisateurs, co-responsables |
| Espaces parasites dans les noms de projets | Nettoyage à l'import et à la saisie |
| Le client n'apparaît que dans le nom du projet | Table `Client` |

## Enseignements

1. **Projets bloqués entre 90 et 99 %.** 8 projets en cours sont à 90 % ou plus. Le dernier kilomètre bloque : déploiement, validation client, formation. → alerte `BLOQUE_EN_FIN`
2. **Le premier blocage est commun à plusieurs projets : serveurs et déploiement.** Environ la moitié des commentaires en parlent (« manque de serveur pour déploiement », « serveur pour déploiement », « libérer l'environnement », « déploiement iOS »…). Invisible projet par projet, évident une fois regroupé. → blocages transverses
3. **La charge est concentrée.** Deux personnes portent à elles seules un tiers du portefeuille (5 et 4 projets). → charge par personne sur le tableau de bord
4. **Le modèle a déjà été amélioré une fois** (ajout de la météo, du budget, des alertes et des échéances) **et il n'est toujours pas rempli.** Le problème n'est pas le modèle mais l'outil et le moment de la saisie (en séance, sans relance, sans contrôle).

## Delta réel entre deux versions du fichier

Comparaison avec la version précédente du suivi, par nom de projet et responsable. **Rien de tout cela n'a été remarqué**, faute d'historique.

| Projet | Avant | Après | Signal |
|---|---|---|---|
| SIGNA BANQUE-A | 80 % | 98 %, passé au rouge | Dégradation de la météo |
| SIGNA ENERGIE-B | 65 %, « Terminé » | 100 %, « Terminé » | Incohérence corrigée |
| Portail Emploi | 99 % | 95 % | **Recul non signalé** |
| SIGNA AGENCE-C | 100 % | vide, toujours « En cours » | Donnée perdue |
| Vérification Identité | vide | 90 % | — |
| 5 projets de l'ancien fichier | présents | **disparus du suivi** | Aucune trace |

Dans PILOT DPI, un projet ne peut pas disparaître (RG-10), et chacun de ces changements apparaît dans la vue delta.

## Ordre de grandeur du temps de réunion

27 projets × 5 minutes ≈ 2 h 15 de tour de table. À 1 min 30 par projet, on tombe à environ 40 minutes.
