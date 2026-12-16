# 09 — Journal des décisions

Chaque décision importante, avec sa raison. Ajouter une entrée quand une décision change, dans le même commit que le changement.

| # | Date | Décision | Raison |
|---|---|---|---|
| D01 | 24/11/2026 | La réunion garde le tour de table de **tous** les projets ; l'outil le raccourcit au lieu de le supprimer | Le but de la réunion est de mettre toute l'équipe au même niveau |
| D02 | 24/11/2026 | Le **delta** est calculé à partir d'un snapshot pris à la clôture de chaque réunion | Montrer ce qui a changé est ce qu'un tableur ne sait pas faire |
| D03 | 24/11/2026 | Le compte rendu est saisi **pendant** la réunion, généré automatiquement, puis relu et modifiable avant l'envoi | Fiabilité et envoi le jour même |
| D04 | 24/11/2026 | Statut `EN_MAINTENANCE` ajouté | Plusieurs projets « Terminé » étaient en réalité encore suivis |
| D05 | 24/11/2026 | La structure reprend le modèle Excel actuel (météo, statuts, alertes, échéances) | L'outil se présente comme la suite de ce modèle, pas comme son concurrent |
| D06 | 24/11/2026 | Signature OSIGN du compte rendu **reportée** ; statut `VALIDE` prévu | Pas indispensable au départ, facile à ajouter |
| D07 | 24/11/2026 | Notifications par **e-mail uniquement** au départ ; canaux interchangeables | WhatsApp demande une validation Meta et a un coût ; l'architecture le rend facile à ajouter |
| D08 | 24/11/2026 | Supabase écarté ; **NestJS + PostgreSQL auto-hébergés** | L'entreprise veut garder le contrôle de l'hébergement ; Supabase auto-hébergé est lourd à maintenir |
| D09 | 24/11/2026 | **React + Vite**, pas Next.js | Backend séparé, application interne derrière une connexion : le rendu côté serveur n'apporte rien et ajouterait un serveur à déployer |
| D10 | 24/11/2026 | Authentification simple (e-mail + mot de passe, JWT, 3 rôles), **sans Keycloak** | Simplicité |
| D11 | 24/11/2026 | Test : web sur Vercel, API et base sur Render ou Railway, **données fictives** (partie test remplacée par D30) ; production : Docker Compose sur une VM interne | Vercel ne fait pas tourner un serveur permanent ni des tâches planifiées ; aucune donnée réelle hors d'ODS |
| D12 | 24/11/2026 | Historique tenu par un **trigger PostgreSQL** et non par l'application | Aucune modification ne peut y échapper |
| D13 | 24/11/2026 | Règles portant sur une seule ligne appliquées **par la base** (CHECK, index partiels) ; règles multi-tables ou liées aux rôles appliquées par l'API | Une règle en base ne peut pas être contournée |
| D14 | 24/11/2026 | Budget conservé, mais visible et modifiable **par le coordinateur seulement** | Jamais rempli dans l'Excel ; information sensible |
| D15 | 24/11/2026 | `Risque` (ce qui pourrait arriver) et `Blocage` (ce qui bloque maintenant) séparés ; un blocage peut toucher plusieurs projets | Rendre visibles les blocages transverses (serveurs de déploiement) |
| D16 | 24/11/2026 | Index uniques partiels déclarés dans Prisma (preview `partialIndexes`) | Sinon Prisma les supprimerait à la migration suivante |
| D17 | 15/12/2026 | Code en **français** pour le métier, anglais pour les termes techniques du framework | Coller au vocabulaire de l'équipe ; le schéma est déjà en français |
| D18 | 15/12/2026 | **Tailwind + shadcn/ui** pour l'interface | Composants copiés dans le projet et entièrement stylables : indispensable pour un design sur mesure et remarquable |
| D19 | 15/12/2026 | **Monorepo pnpm** avec `packages/contrats` (Zod partagé) ; validation **Zod** des deux côtés au lieu de class-validator | Une seule définition des types et des règles de saisie pour le front et le back |
| D20 | 15/12/2026 | Architecture modulaire : un module par domaine, **événements internes** entre modules, interfaces pour les canaux de notification, le stockage et le PDF | Projet évolutif : ajouter un domaine ou un canal sans réécrire l'existant |
| D21 | 15/12/2026 | Champ `Utilisateur.doitChangerMotDePasse` ajouté | Comptes créés par le coordinateur avec un mot de passe temporaire |
| D22 | 15/12/2026 | Codes projet attribués par une séquence PostgreSQL (`prochain_code_projet()`) | Aucun doublon, même avec des créations simultanées ou après un import |
| D23 | 15/12/2026 | PDF par Puppeteer, à partir du **même gabarit HTML** que l'aperçu à l'écran | Le PDF ressemble exactement à ce qu'on a relu |
| D24 | 15/12/2026 | Le design visuel est une étape dédiée ; d'ici là, interface neutre construite **uniquement sur des tokens** | Appliquer le design sans réécrire les composants |
| D25 | 16/12/2026 | **Vitest** pour les tests de l'API (au lieu de Jest), comme pour le web | NestJS 12 est publié en ESM uniquement et son modèle de projet utilise Vitest ; Jest gère mal l'ESM. Un seul outil de test dans tout le monorepo. Confirmé par Bachir le 16/12/2026. |
| D26 | 16/12/2026 | **TypeScript 6.0** et non 7 | typescript-eslint, la CLI Nest et l'écosystème de tests ne prennent pas encore en charge TypeScript 7 |
| D27 | 16/12/2026 | **Node 24 LTS** imposé par `devEngines.runtime` (téléchargé par pnpm si besoin) | Prisma 7, jsdom et lint-staged exigent un Node récent (≥ 22.18, voire 24.15) ; le poste peut garder une autre version |
| D28 | 16/12/2026 | PostgreSQL de développement exposé sur le port **5433** (modifiable par `POSTGRES_PORT`) | Évite le conflit avec un PostgreSQL déjà installé sur le poste |
| D29 | 16/12/2026 | La stack est séparée en **choix structurants** (Docker auto-hébergé, NestJS + PostgreSQL, Prisma, historique par trigger, SPA React, monorepo avec contrats partagés, Tailwind + shadcn/ui, authentification interne) et **bibliothèques au choix de Claude**, guidées par des exigences : TypeScript strict, aucun service externe en production, léger, testable, sécurisé | Garder la main sur l'architecture sans figer des bibliothèques qui évoluent vite ; chaque choix de bibliothèque est tracé ici |
| D30 | 16/12/2026 | Environnement de **test** : tout sur **Render**, un seul Web Service (NestJS sert aussi le web) + une base PostgreSQL Render, à la place de Vercel. Remplace la partie test de D11 ; la **production ne change pas** (Docker Compose sur la VM ODS) | Un seul service à déployer, une seule origine comme en production (pas de CORS ni de cookies inter-domaines), serveur permanent pour les tâches planifiées |
