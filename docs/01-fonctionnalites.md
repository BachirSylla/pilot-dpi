# 01 — Fonctionnalités

Dix fonctionnalités, organisées selon le moment où on les utilise. Chacune liste ses user stories et ses **critères d'acceptation**, que les tests doivent vérifier.

Rôles : **C** = Coordinateur · **R** = Responsable de projet · **M** = Membre.

---

## AVANT LA RÉUNION

### F1 — Gérer les projets

**User stories**
- En tant que C, je crée un projet avec son client, ses responsables, ses dates et sa priorité.
- En tant que C, je modifie n'importe quelle information d'un projet, y compris le budget.
- En tant que C, je clôture, suspends ou remets en cours un projet.
- En tant que R/M, je consulte la liste de tous les projets, je la filtre et je la trie.

**Critères d'acceptation**
- Le code projet (`P001`, `P002`…) est attribué automatiquement et ne change jamais.
- Création : nom, responsable principal, date de début et date de fin prévue sont obligatoires.
- Un projet a un seul responsable principal et peut avoir des co-responsables.
- Un projet qui apparaît déjà dans une réunion clôturée ne peut pas être supprimé. Il est clôturé (`TERMINE`) ou suspendu.
- La liste se filtre par statut, météo, client, responsable et priorité. On peut chercher par nom ou par code.
- La liste se trie par code, nom, avancement, date de fin, météo ou date de dernière mise à jour.
- Les filtres actifs sont conservés dans l'URL, pour pouvoir partager un lien.

### F2 — Mettre à jour son projet

**User stories**
- En tant que R, je reçois un e-mail deux jours avant la réunion avec la liste de mes projets à mettre à jour.
- En tant que R, je mets à jour ma fiche en moins de 2 minutes : avancement, météo, statut, fait marquant, dates, jalons, risques, blocages.
- En tant que R, je valide ma fiche même si rien n'a changé (« Rien de nouveau »).
- En tant que C, je vois la veille de la réunion qui n'a pas mis sa fiche à jour, et je relance en un clic.

**Critères d'acceptation**
- Le formulaire est pré-rempli avec les valeurs actuelles.
- Les valeurs de la dernière réunion sont affichées à côté de chaque champ, pour comparer.
- Valider la fiche met `derniereMiseAJour` à maintenant, même sans changement.
- Un R ne modifie que ses projets (principal ou co-responsable). Il ne voit ni ne modifie le budget.
- Les règles de cohérence de `04-regles-metier.md` sont vérifiées **à la saisie**, avec un message clair qui dit quoi corriger.
- Sur mobile (400 px), la mise à jour reste faisable d'une main.

---

## PENDANT LA RÉUNION

### F3 — Écran de réunion

**User stories**
- En tant que C, je planifie une réunion (date, heure, lieu, ordre du jour) et les participants reçoivent une invitation par e-mail.
- En tant que C, j'ouvre la réunion : les projets défilent un par un, avec ce qui a changé depuis la dernière réunion mis en évidence.
- En tant que C (animateur ou secrétaire), je note pour chaque projet les points abordés et les blocages évoqués, et j'ajoute des décisions et des actions.
- En tant que C, je vois en tête de réunion les actions de la réunion précédente qui ne sont pas soldées.
- En tant que C, j'ajoute des points divers, des sujets qui ne concernent aucun projet.
- En tant que C, je pointe les présents, les absents et les excusés.
- En tant que C, je clôture la réunion.

**Critères d'acceptation**
- Ordre par défaut : d'abord les **nouveaux projets**, puis les projets **rouges**, puis les **oranges**, puis les autres par code. L'animateur peut réordonner.
- Pour chaque projet, l'écran montre l'avancement avant et après avec l'écart, la météo avant et après, le glissement de la date de fin, les nouveaux risques et blocages, les actions ouvertes, et le badge « NOUVEAU ».
- Un recul d'avancement et une météo qui se dégrade sont signalés visuellement de façon évidente.
- Une case « traité » marque chaque projet passé en revue, et une barre de progression montre la réunion (« 12 / 27 projets »).
- Une rubrique « Blocages transverses » regroupe les blocages ouverts liés à plusieurs projets.
- La saisie est enregistrée automatiquement, sans bouton « Enregistrer ». Une coupure réseau ne fait rien perdre : la saisie est reprise au retour de la connexion.
- La clôture demande une confirmation, puis appelle `cloturer_reunion()` : photo de tous les projets, statut `CLOTUREE`. Une réunion clôturée n'est plus modifiable.
- L'écran est utilisable projeté sur un grand écran : texte lisible à 3 mètres, mode plein écran.

---

## APRÈS LA RÉUNION

### F4 — Compte rendu automatique

**User stories**
- En tant que C, j'obtiens dès la clôture un compte rendu généré à partir de ce qui a été saisi.
- En tant que C, je relis et corrige le compte rendu avant de l'envoyer.
- En tant que C, je l'envoie par e-mail à tous les participants, en PDF joint et avec un lien vers l'application.
- En tant que M, je retrouve tous les comptes rendus passés.

**Critères d'acceptation**
- Contenu dans cet ordre :
  1. En-tête : numéro et date de la réunion, animateur, présents, absents, excusés
  2. Synthèse : nombre de projets par météo et par statut, nouveaux projets, projets passés au rouge
  3. Suivi des actions de la réunion précédente (faites, en retard, reportées)
  4. Pour chaque projet : avancement avec delta, météo, points abordés, blocages, décisions, actions
  5. Blocages transverses
  6. Points divers
  7. Récapitulatif de toutes les nouvelles actions : qui, quoi, pour quand
  8. Date de la prochaine réunion si elle est planifiée
- Le compte rendu est stocké en JSON structuré (`CompteRendu.contenu`), modifiable, puis rendu en HTML et en PDF à partir du **même gabarit**.
- Statuts : `BROUILLON` puis `DIFFUSE`. À chaque modification après diffusion, `version` augmente de 1 et le PDF est régénéré.
- L'envoi passe par le module de notifications (voir F8), jamais par un appel SMTP direct.

### F5 — Suivi des actions

**User stories**
- En tant que R, je vois toutes mes actions, triées par échéance, et je les marque comme faites.
- En tant que R, je reçois un rappel la veille de l'échéance, puis une relance si l'action est en retard.
- En tant que C, je vois toutes les actions ouvertes, en retard et à venir.

**Critères d'acceptation**
- Une action a toujours un libellé, un responsable et une échéance.
- Statuts : `A_FAIRE`, `EN_COURS`, `FAITE` (avec la date de réalisation enregistrée automatiquement), `ANNULEE` (commentaire obligatoire).
- Une action non soldée réapparaît à chaque réunion jusqu'à ce qu'elle soit faite ou annulée.
- Une action peut être liée à un projet, un blocage ou une décision, ou à aucun.

---

## EN PERMANENCE

### F6 — Tableau de bord

**Critères d'acceptation**
- En haut : nombre de projets actifs, répartition par météo, projets en alerte, actions en retard, taux de fiches à jour avant la prochaine réunion.
- Liste « À regarder en premier » : projets rouges, alertes critiques, actions en retard.
- Charge par personne : nombre de projets et d'actions ouvertes par responsable.
- Évolution de l'avancement moyen et de la météo sur les dernières réunions, calculée à partir des snapshots.
- Le budget n'apparaît que pour le coordinateur.
- Chaque chiffre est cliquable et mène à la liste filtrée correspondante.

### F7 — Historique d'un projet

**Critères d'acceptation**
- Sur la fiche projet, un onglet « Historique » affiche une chronologie : qui a changé quel champ, quand, avant et après. Les libellés sont lisibles (« Avancement : 80 % → 98 % »), pas les noms de colonnes.
- Un graphique montre l'avancement du projet réunion après réunion, à partir des snapshots.
- La lecture vient de la table `historique`, qui n'est jamais écrite par l'application.

### F8 — Alertes et notifications automatiques

**Critères d'acceptation**
- Les 7 types d'alertes sont calculés par une tâche planifiée toutes les heures, selon les règles de `04-regles-metier.md`. Les seuils se règlent dans `Parametre`.
- Une alerte se résout automatiquement quand sa condition disparaît.
- Le coordinateur peut ignorer une alerte en donnant un motif.
- Les notifications passent par une file (`Notification`) traitée par une tâche planifiée : 3 tentatives au plus, erreur enregistrée.
- Le canal `EMAIL` est le seul implémenté. Ajouter un canal ne doit demander qu'un nouvel adaptateur (voir `05-architecture.md`).
- Les e-mails sont en HTML simple, lisibles sur mobile, avec un lien direct vers l'écran concerné.

### F9 — Utilisateurs et rôles

**Critères d'acceptation**
- Seul le C crée les comptes, avec un mot de passe temporaire. L'utilisateur doit le changer à la première connexion (`doitChangerMotDePasse`).
- Le C peut réinitialiser un mot de passe et changer un rôle.
- Un utilisateur qui part est **désactivé**, jamais supprimé. Il ne peut plus se connecter, mais son nom reste dans l'historique.
- Mot de passe : 10 caractères minimum. Après 5 échecs en 15 minutes, la connexion est bloquée 15 minutes.
- La session dure 8 heures (cookie httpOnly, `SameSite=Lax`, `Secure` en production).

### F10 — Import et export Excel

**Critères d'acceptation**
- **Import** (C uniquement) du fichier « Récapitulatif des projets » au format actuel. Le format exact et le traitement des anomalies sont décrits dans `04-regles-metier.md`.
- L'import commence toujours par un **aperçu** : projets créés, responsables reconnus ou à créer, anomalies corrigées automatiquement, lignes rejetées. Rien n'est écrit avant confirmation.
- **Export** à tout moment de la liste des projets, filtres appliqués, au même format de colonnes que le fichier actuel.
- Test obligatoire avec `docs/annexes/exemple-import-fictif.xlsx`, qui reproduit les défauts du vrai fichier.
