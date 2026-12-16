# 02 — Écrans et parcours

Neuf écrans. Les maquettes visuelles seront produites à l'étape « Design » (voir `06-design-ux.md`). En attendant, ce document fixe **ce que chaque écran contient et permet**, pas son apparence.

## Navigation

- Barre latérale (repliable ; menu en bas d'écran sur mobile) : Tableau de bord · Projets · Réunions · Mes actions · Administration (C uniquement).
- En haut : recherche globale (projets, actions, réunions) au clavier avec `Ctrl+K`, notifications, profil.
- Une bannière discrète rappelle la prochaine réunion et l'état de mes fiches (« Réunion jeudi 10 h · 2 fiches à mettre à jour »).

| Route | Écran | Accès |
|---|---|---|
| `/connexion` | Connexion | Public |
| `/` | Tableau de bord | Tous |
| `/projets` | Liste des projets | Tous |
| `/projets/:code` | Fiche projet | Tous (modification selon le rôle) |
| `/reunions` | Réunions | Tous |
| `/reunions/:numero/seance` | Écran de réunion | C pour saisir, tous pour suivre en lecture |
| `/reunions/:numero/compte-rendu` | Compte rendu | Tous (modification : C) |
| `/mes-actions` | Mes actions | Tous |
| `/alertes` | Alertes actives, critiques, ignorées, résolues (« Ignorer » : C) | Tous |
| `/administration` | Utilisateurs, clients, paramètres, import | C |

---

## 1. Connexion
E-mail et mot de passe. Si c'est la première connexion, l'écran enchaîne sur le changement de mot de passe. Les messages d'erreur ne disent pas si l'e-mail existe.

## 2. Tableau de bord
- **Ligne de chiffres clés** : projets actifs · répartition par météo · alertes actives · actions en retard · fiches à jour pour la prochaine réunion (12 / 18).
- **« À regarder en premier »** : projets rouges, alertes critiques et actions en retard, triés par gravité.
- **Prochaine réunion** : date, compte à rebours, fiches pas encore à jour.
- **Charge par personne** : barres horizontales (projets et actions par responsable).
- **Tendance** : avancement moyen et météo sur les 6 dernières réunions.
- Pour un R : un bloc « Mes projets » et « Mes actions » en tête.
- Chaque chiffre ouvre sa liste filtrée : projets actifs, projets d'une météo, alertes (`/alertes`), actions en retard, projets d'une personne. Le bandeau propose au coordinateur « Relancer les retardataires » (D78, D79).

## 3. Liste des projets
- Tableau dense et lisible : code, nom, client, responsable(s), statut, météo, avancement (barre), date de fin prévue, dernière mise à jour (« il y a 3 j »), indicateur « fiche à jour pour la prochaine réunion ».
- Filtres en haut, sous forme de puces ; recherche ; tri par colonne ; vue en cartes sur mobile.
- Un clic sur une ligne ouvre la fiche.
- Actions du C : « Nouveau projet », « Importer », « Exporter ».

## 4. Fiche projet
- **En-tête** : code, nom, client, statut, météo, avancement, responsables, dates, et un bouton « Mettre à jour » pour le R du projet.
- **Onglets** :
  - *Vue d'ensemble* : fait marquant, jalons (frise), risques ouverts, blocages ouverts, actions ouvertes.
  - *Historique* : chronologie des modifications, graphique de l'avancement réunion après réunion.
  - *Réunions* : ce qui a été dit sur ce projet à chaque réunion (points abordés, décisions).
- **Mise à jour** : panneau latéral (plein écran sur mobile). Champs pré-remplis, valeur de la dernière réunion à côté de chaque champ, bouton « Rien de nouveau ».

## 5. Réunions
- La prochaine réunion planifiée en tête, avec un bouton « Ouvrir la séance » pour le C.
- La liste des réunions passées : numéro, date, nombre de projets traités, décisions, actions, lien vers le compte rendu.
- Le C dispose d'un bouton « Planifier une réunion ».

## 6. Écran de réunion — l'écran le plus important

Il est pensé pour être **projeté** pendant que le C ou le secrétaire saisit.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Réunion n° 24 · jeu. 18 déc. · 12 / 27 traités ▓▓▓▓▓▓░░░░░  [Clôturer] │
├───────────────┬─────────────────────────────────────────────────────────┤
│ Actions de la │  P002 · SIGNA BANQUE-A          ● ROUGE (était VERT)   │
│ réunion préc. │  Avancement  80 % → 98 %  (+18)                         │
│ (3 en retard) │  Fin prévue  15 mars → 15 avr.  (glissement +31 j)      │
│───────────────│  Fait marquant : …                                       │
│ Liste des     │  Blocages ouverts · Risques · Actions ouvertes           │
│ projets       │ ─────────────────────────────────────────────────────── │
│ ● P028 NOUV.  │  Points abordés   [ zone de saisie libre             ]   │
│ ● P002 rouge  │  Blocages évoqués [                                  ]   │
│ ● P013 recul  │  [+ Décision]  [+ Action]                                │
│ ✓ P001        │                                   [✓ Traité · Suivant →] │
│ …             │                                                          │
│───────────────│                                                          │
│ Blocages      │                                                          │
│ transverses   │                                                          │
│ Points divers │                                                          │
└───────────────┴─────────────────────────────────────────────────────────┘
```

- Raccourcis clavier : `→` projet suivant · `←` précédent · `D` nouvelle décision · `A` nouvelle action · `T` marquer traité · `F` plein écran.
- « + Action » ouvre une saisie rapide sur une ligne : libellé, responsable (autocomplétion), échéance (raccourcis « +1 sem. », « +2 sem. », « prochaine réunion »).
- Enregistrement automatique, avec un indicateur discret « Enregistré ».
- La clôture affiche un récapitulatif (projets traités ou non, décisions, actions) avant de confirmer.

## 7. Compte rendu
- Aperçu fidèle du PDF, avec les sections de F4.
- Le C passe en mode édition pour corriger directement les textes.
- Boutons : « Télécharger le PDF », « Envoyer aux participants » (avec confirmation de la liste des destinataires), puis la date d'envoi et la version.

## 8. Mes actions
- Trois groupes : **En retard** · **Cette semaine** · **Plus tard**. Plus « Faites récemment », replié.
- Une case à cocher pour marquer « faite », ou un menu pour changer le statut et ajouter un commentaire.
- Le C peut basculer sur « Toutes les actions », filtrables par responsable, projet ou réunion.

## 9. Administration (C)
- **Utilisateurs** : créer, désactiver, réinitialiser le mot de passe, changer le rôle.
- **Clients** : liste et création.
- **Paramètres** : délais de rappel et seuils d'alerte, avec l'explication de chacun.
- **Import Excel** : téléversement, puis aperçu, puis confirmation (F10).
- **Notifications** : la file d'envoi et les échecs, avec un bouton « Réessayer ».

---

## Parcours type d'un cycle de réunion

1. **J-7** : le C planifie la réunion. Les participants reçoivent l'invitation.
2. **J-2** : rappel automatique aux R dont la fiche n'a pas été validée depuis la dernière réunion.
3. **J-1** : le tableau de bord du C montre les fiches à jour (« 15 / 18 »). Il relance les retardataires en un clic.
4. **Jour J** : le C ouvre la séance. Les nouveaux projets passent en premier, puis les rouges, puis les oranges, puis les autres. Le secrétaire saisit au fil de l'eau.
5. **Fin de réunion** : le C clôture. Les snapshots sont pris et le compte rendu est généré en brouillon.
6. **Le jour même** : le C relit, corrige et envoie le compte rendu en PDF à tous les participants.
7. **Entre deux réunions** : rappels avant échéance, relances d'actions, alertes recalculées toutes les heures.
