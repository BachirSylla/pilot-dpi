# 04 — Règles métier

Chaque règle porte un identifiant (`RG-xx`) à citer dans les tests (`it('RG-03 : …')`).

---

## 1. Règles de cohérence d'un projet

| Id | Règle | Où elle est appliquée |
|---|---|---|
| RG-01 | Un projet `TERMINE` est à 100 % d'avancement | Base (CHECK) **et** API (message clair) |
| RG-02 | L'avancement est un entier entre 0 et 100 | Base + API |
| RG-03 | La date de fin prévue n'est pas antérieure à la date de début | Base + API |
| RG-04 | Un seul responsable principal par projet | Base (index unique partiel) + API |
| RG-05 | À la création via l'API : nom, responsable principal, date de début et date de fin prévue sont obligatoires (l'import Excel en est dispensé) | API |
| RG-06 | Météo obligatoire si le statut est `EN_COURS` ou `EN_MAINTENANCE` | API |
| RG-07 | Météo `ORANGE` ou `ROUGE` : fait marquant non vide **et** au moins une action ouverte liée au projet. Dans le formulaire, passer au rouge propose de créer l'action sur place. | API |
| RG-08 | Passage à `TERMINE` : `dateFinReelle` prend la date du jour si elle est vide | API |
| RG-09 | Avancement à 100 % avec un statut `EN_COURS` : l'interface suggère « Terminé » ou « En maintenance », sans bloquer | Web |
| RG-10 | Un projet présent dans une réunion clôturée ne se supprime pas | Base (clé étrangère) |
| RG-11 | Le code projet (`P001`…) est attribué par `prochain_code_projet()` et ne change jamais. Après un import : `recaler_code_projet()`. | Base |
| RG-12 | Budget : lu et modifié par le `COORDINATEUR` uniquement, retiré des réponses API pour les autres rôles | API |
| RG-13 | Seul un `RESPONSABLE` ou un `COORDINATEUR` est responsable principal ou co-responsable d'un projet. Quand le coordinateur désigne un `MEMBRE` (création, changement de responsables, remplacement à la désactivation, import), l'interface l'avertit (« X deviendra responsable ») et l'API le passe `RESPONSABLE` **dans la même transaction** que le rattachement. Le rattachement est historisé par le trigger (`projet_responsables`) ; le changement de rôle est tracé dans le journal de l'API, car la table `utilisateurs` n'est pas historisée (elle contient l'empreinte du mot de passe). Jamais de rétrogradation automatique ; repasser `MEMBRE` une personne encore responsable d'un projet est refusé. | API + Web |
| RG-14 | Quand le coordinateur remplace le responsable principal ou retire un co-responsable, l'interface propose de transférer au **responsable principal** les actions ouvertes de la personne retirée sur ce projet (liste à cocher, cochées par défaut). Le transfert se fait dans la même transaction que le changement de responsables ; une action qui n'est pas une action ouverte d'une personne retirée, sur ce projet, est refusée et rien n'est écrit. | API + Web |
| RG-15 | Avant de désactiver un utilisateur, l'interface montre ses projets (principal ou co) et ses actions ouvertes et propose un remplaçant pour chacun ; une action d'un projet suit par défaut le remplaçant de ce projet. Réaffectations et désactivation se font en une transaction. Ce qui n'est pas réaffecté reste au nom de la personne. Un projet non terminé dont le responsable principal est absent **ou désactivé** apparaît dans les anomalies « responsable à désigner » (D37). | API + Web |

**Fiche à jour.** Une fiche est « à jour pour la prochaine réunion » si `derniereMiseAJour` est postérieure à `clotureeAt` de la dernière réunion clôturée. S'il n'y a encore aucune réunion clôturée, il suffit que `derniereMiseAJour` ne soit pas vide.

**Projets concernés par une réunion** : statuts `NON_DEMARRE`, `EN_COURS`, `EN_MAINTENANCE`, `SUSPENDU`, plus les projets passés `TERMINE` depuis la réunion précédente, pour annoncer leur fin.

---

## 2. Droits par rôle

| Action | Coordinateur | Responsable | Membre |
|---|:-:|:-:|:-:|
| Voir tous les projets, réunions, comptes rendus, actions | ✓ | ✓ | ✓ |
| Voir le budget | ✓ | — | — |
| Créer, supprimer un projet, changer ses responsables (RG-13, RG-14) | ✓ | — | — |
| Être responsable principal ou co-responsable d'un projet (RG-13) | ✓ | ✓ | — (devient R) |
| Mettre à jour un projet (avancement, météo, statut, jalons, risques, blocages) | ✓ (tous) | ✓ (les siens) | — |
| Planifier, ouvrir, animer, clôturer une réunion | ✓ | — | — |
| Créer une décision ou une action en réunion | ✓ | — | — |
| Changer le statut d'une action | ✓ (toutes) | ✓ (les siennes) | ✓ (les siennes) |
| Modifier et envoyer un compte rendu | ✓ | — | — |
| Ignorer une alerte | ✓ | — | — |
| Gérer utilisateurs (dont la désactivation avec réaffectation, RG-15), clients, paramètres, import | ✓ | — | — |
| Exporter la liste des projets | ✓ | ✓ | ✓ |

« Les siens » : projets dont l'utilisateur est responsable principal ou co-responsable ; actions dont il est le responsable.
Le contrôle se fait **côté API** (guard de rôle + vérification de propriété dans le service). Masquer un bouton côté web ne suffit pas.

---

## 3. Réunions

| Id | Règle |
|---|---|
| RG-20 | Une seule réunion `EN_COURS` à la fois |
| RG-21 | À l'ouverture : `reunionPrecedenteId` reçoit la dernière réunion `CLOTUREE`, et un `PointProjetReunion` est créé pour chaque projet concerné |
| RG-22 | Ordre par défaut de passage : nouveaux projets, puis `ROUGE`, puis `ORANGE`, puis les autres par code. Réordonnable. |
| RG-23 | La clôture est possible même si des projets ne sont pas traités : un avertissement liste lesquels |
| RG-24 | La clôture appelle `cloturer_reunion()` (snapshot de tous les projets, statut `CLOTUREE`), puis émet l'événement `reunion.cloturee` |
| RG-25 | Une réunion clôturée n'est plus modifiable. Seul son compte rendu l'est, par versions. |
| RG-26 | Les actions dont le statut est `A_FAIRE` ou `EN_COURS` apparaissent dans toutes les réunions suivantes jusqu'à ce qu'elles soient soldées |
| RG-27 | Une action `ANNULEE` exige un commentaire ; une action `FAITE` enregistre `dateRealisation` |

---

## 4. Alertes

Une tâche planifiée tourne **toutes les heures**. Elle calcule l'ensemble des alertes qui devraient être actives, puis :
- elle crée celles qui manquent ;
- elle passe en `RESOLUE` (avec `resolueAt`) les alertes `ACTIVE` dont la condition a disparu ;
- elle laisse en place les alertes `IGNOREE` tant que leur condition dure. Elle ne recrée pas d'alerte active pour une clé qui a une alerte `IGNOREE` non résolue. Quand la condition disparaît, elle renseigne `resolueAt` de l'alerte ignorée.

Les seuils sont lus dans `Parametre` à chaque exécution.

| Type | Condition | Niveau | Clé |
|---|---|---|---|
| `FICHE_NON_A_JOUR` | Une réunion `PLANIFIEE` a lieu dans `RAPPEL_JOURS_AVANT_REUNION` jours au plus, et la fiche d'un projet concerné n'est pas à jour | ATTENTION | `FICHE_NON_A_JOUR:<projetId>:<reunionId>` |
| `PROJET_STAGNANT` | Statut `EN_COURS`, avancement < 100, et avancement identique dans les `SEUIL_STAGNATION_REUNIONS` derniers snapshots et aujourd'hui | ATTENTION | `PROJET_STAGNANT:<projetId>` |
| `BLOQUE_EN_FIN` | Statut `EN_COURS`, avancement ≥ `SEUIL_BLOCAGE_FIN_POURCENT` et < 100, et cela depuis plus de `SEUIL_BLOCAGE_FIN_JOURS` jours (date du premier snapshot de la série continue au-dessus du seuil) | ATTENTION | `BLOQUE_EN_FIN:<projetId>` |
| `DATE_DEPASSEE` | `dateFinPrevue` < aujourd'hui et statut hors `TERMINE` et `SUSPENDU` | CRITIQUE | `DATE_DEPASSEE:<projetId>` |
| `JALON_EN_RETARD` | Jalon `A_VENIR` ou `EN_COURS` avec `dateFinPrevue` < aujourd'hui | ATTENTION | `JALON_EN_RETARD:<jalonId>` |
| `METEO_SANS_ACTION` | Météo `ORANGE` ou `ROUGE` sans aucune action ouverte liée au projet | ROUGE → CRITIQUE · ORANGE → ATTENTION | `METEO_SANS_ACTION:<projetId>` |
| `ACTION_EN_RETARD` | Action `A_FAIRE` ou `EN_COURS` dont l'échéance est passée. Elle devient CRITIQUE après 7 jours de retard (mettre à jour le niveau de l'alerte existante). | ATTENTION → CRITIQUE | `ACTION_EN_RETARD:<actionId>` |

« Aujourd'hui » s'entend dans le fuseau `Africa/Dakar`.

Message de `DATE_DEPASSEE` quand la météo est `VERT` : « Fin prévue dépassée de N j, mais au vert : date ou météo à mettre à jour » (l'une des deux informations est fausse). Sinon : « Fin prévue le …, dépassée ».

**RG-28 — Ordre de « À regarder en premier » (tableau de bord).** Quatre groupes, dans cet ordre :
1. projets `ROUGE` : d'abord ceux passés au rouge depuis la dernière réunion clôturée, puis les autres ;
2. projets avec une alerte `CRITIQUE` (par exemple date dépassée) ;
3. projets `ORANGE`, reculs d'avancement depuis la dernière réunion et autres alertes ;
4. actions en retard, les plus en retard d'abord.

Dans chaque groupe, le plus ancien problème en premier : date de fin prévue pour une date dépassée, date de détection pour une autre alerte, dernière mise à jour de la fiche pour un passage au rouge, une météo orange ou un recul. Les fiches pas à jour n'y figurent pas : le bandeau de la prochaine réunion les porte.

---

## 5. Notifications

Toutes passent par la table `Notification`, puis par le service d'envoi. Jamais d'appel SMTP direct depuis un module métier.

| Type | Quand | Destinataires | Regroupement |
|---|---|---|---|
| `INVITATION_REUNION` | À la planification, et à chaque changement de date | Tous les utilisateurs actifs | — |
| `RAPPEL_MISE_A_JOUR` | `RAPPEL_JOURS_AVANT_REUNION` jours avant la réunion, à 8 h | Responsables (principaux et co-responsables) dont au moins une fiche n'est pas à jour | **Un seul e-mail par personne**, listant tous ses projets |
| `RELANCE_ACTION` | `RELANCE_ACTION_JOURS_AVANT` jour(s) avant l'échéance à 8 h ; le lendemain de l'échéance si l'action n'est pas faite ; puis chaque lundi | Responsable de l'action | Un e-mail quotidien par personne au plus, regroupant ses actions |
| `ALERTE` | Chaque jour à 8 h, s'il y a de nouvelles alertes CRITIQUE | Coordinateurs | Un récapitulatif quotidien |
| `COMPTE_RENDU` | Quand le coordinateur clique sur « Envoyer » | Tous les participants de la réunion, présents ou non | PDF joint et lien |

Envoi : une tâche planifiée toutes les minutes traite les notifications `EN_ATTENTE` dont `planifieeAt` est dépassé. 3 tentatives au plus, espacées de 5 puis 30 minutes. Ensuite le statut passe à `ECHEC`, l'erreur est enregistrée, et la notification apparaît dans l'administration.

---

## 6. Import du fichier Excel

**Format reconnu** (« Récapitulatif des projets », voir `annexes/exemple-import-fictif.xlsx`) :

- Feuille `Récapitulatif`. La ligne d'en-tête est **recherchée** dans les 30 premières lignes : c'est celle qui contient « Projet » et « Responsable ». Ne jamais la coder en dur à la ligne 15.
- Colonnes, identifiées par leur intitulé et non par leur lettre : `N°`, `Projet`, `Responsable`, `Début`, `Fin prévue`, `Avancement (%)`, `Météo`, `Statut`, `Commentaire / fait marquant`, `Budget prévu (FCFA)`, `Consommé (FCFA)`.
- La lecture s'arrête à la première ligne où `Projet` est vide, ou à la ligne « TOTAL / MOYENNE ».
- Les onglets « Projets en alerte » et « Échéances » **ne sont pas importés** (D61). S'ils contiennent des lignes autres que l'exemple du modèle, l'aperçu le signale (anomalie `ONGLET_NON_IMPORTE`, D36) : le coordinateur saisit ces blocages et ces actions à la main après l'import réel.

**Traitement des anomalies**, toutes affichées dans l'aperçu :

| Cas rencontré dans le vrai fichier | Traitement |
|---|---|
| Espaces doubles ou en fin de nom (« OSIGN  ASIN ») | Nettoyés automatiquement |
| Numéros en double dans `N°` | La colonne est ignorée ; les codes `P001`… sont attribués dans l'ordre des lignes |
| Responsable vide | Projet créé sans responsable, anomalie « responsable à désigner » |
| Responsable rapproché d'un compte `MEMBRE` | Le compte devient `RESPONSABLE` à la confirmation (RG-13) |
| Co-responsables (« A /B », « B/A ») | Découpage sur `/` : le premier est principal, les suivants co-responsables |
| Nom de responsable inconnu | Rapprochement avec les utilisateurs existants, sans tenir compte de la casse, des accents ni de l'ordre prénom/nom. Sinon, l'aperçu propose de l'associer à un utilisateur existant ou de créer le compte (le coordinateur saisit l'e-mail). |
| Avancement `0.98`, `98`, `98%` ou `1` | Valeur ≤ 1 ou cellule au format pourcentage : multipliée par 100 (`1` donne 100 %). Résultat arrondi à l'entier. |
| Avancement vide | 0 %, anomalie « avancement à renseigner » |
| `Terminé` avec un avancement inférieur à 100 % ou vide | Avancement forcé à 100 % (RG-01), anomalie signalée |
| 100 % avec le statut `En cours` | Conservé tel quel, anomalie « à vérifier : terminé ou en maintenance ? » |
| Statuts écrits librement (« en attente », « En cours », « Terminé ») | Correspondance insensible à la casse et aux accents. « en attente » devient `SUSPENDU`. Un statut inconnu devient `EN_COURS`, avec une anomalie. |
| Météo vide | Laissée vide, anomalie si le projet est actif (RG-06) |
| Dates vides | Acceptées (dispense de RG-05), anomalie « dates à renseigner » |
| Client absent du fichier | `clientId` vide, anomalie « client à renseigner » |
| Projet dont le nom normalisé existe déjà en base | Ligne marquée « déjà présent » et ignorée par défaut |

Après confirmation, tout est écrit dans **une seule transaction** (avec `executerEnTantQue`), puis `recaler_code_projet()` est appelé. Les anomalies restantes deviennent visibles sur le tableau de bord du coordinateur (« 27 fiches à compléter »).

---

## 7. Formats d'affichage

- Dates : `15 déc. 2026`. Date et heure : `jeu. 18 déc. · 10 h 00`. Dates relatives pour les mises à jour : « il y a 3 jours ».
- Pourcentages : `98 %` (espace insécable). Écarts : `+18` ou `−4`, avec le vrai signe moins.
- Montants : `25 000 000 FCFA` (espaces insécables).
- Noms de personnes : `Prénom NOM`.
