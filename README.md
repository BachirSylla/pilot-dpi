# PILOT DPI

Plateforme interne d'ODS pour piloter les projets du DPI et tenir les réunions de coordination : fiches projet mises à jour avant la réunion, écran de séance qui montre ce qui a changé, compte rendu généré automatiquement, actions suivies et relancées, alertes, historique complet.

## Où en est le projet

Étapes 1 (socle), 2 (mise à jour de fiche, jalons, risques, blocages, historique) 3 (réunions, écran de séance, suivi des actions) et 4 (compte rendu, notifications par e-mail) fusionnées : première version utilisable, avec le design « Le mouvement d'abord ». Étape en cours : tableau de bord et alertes (voir `docs/07-feuille-de-route.md`).
Pour démarrer en local, voir la section « Commandes » de `CLAUDE.md`.

## Lire les spécifications

Commencer par `CLAUDE.md` (vue d'ensemble, stack, règles), puis les documents de `docs/`, numérotés de 00 à 09.
Le diagramme de classes se consulte en ouvrant `docs/annexes/modele-de-donnees.html` dans un navigateur.

## Stack

NestJS · PostgreSQL 16 · Prisma 7 · React + Vite · Tailwind + shadcn/ui · Docker Compose

## Porteur

Bachir Sylla — Département Production & Ingénierie, ODS
