# 08 — Déploiement

## Les trois environnements

| Environnement | Où | Données | Rôle |
|---|---|---|---|
| **Développement** | Poste du développeur, `docker-compose.dev.yml` (PostgreSQL 16 + Mailpit) | Seed fictif | Coder et tester |
| **Test (démonstration)** | **Render** : un seul Web Service (NestJS sert l'API et le build du web) + une base PostgreSQL Render | **Fictives uniquement** | Montrer l'application, faire tester l'équipe |
| **Production** | VM interne d'ODS, `docker-compose.yml` | Réelles | Utilisation quotidienne. Déployée par le responsable technique, pas par le développeur. |

**Pourquoi un seul service Render pour le test ?** Un serveur NestJS permanent fait tourner les tâches planifiées (rappels, alertes, file d'e-mails), ce que des fonctions à la demande comme Vercel ne permettent pas. Servir le web depuis NestJS donne une seule origine, comme en production derrière Nginx : pas de CORS ni de cookies inter-domaines, et un seul service à déployer.

**Ce choix ne concerne que l'environnement de test.** La production reste sur la VM interne d'ODS avec `docker-compose.yml` (Nginx sert le web et relaie `/api` vers l'API).

### Environnement de test sur Render

Décrit par `render.yaml` (Blueprint) à la racine du dépôt :

- **Web Service Docker** construit depuis `docker/api.Dockerfile`. Render construit la **dernière étape** du Dockerfile, `test-render` (Render ne permet pas de choisir une cible) : l'API, le build du web servi par l'API (`SERVIR_WEB=true`, D41) et Chromium pour les PDF.
- Au démarrage : `prisma migrate deploy`, puis `seed --si-vide` (données fictives **seulement si la base n'a encore aucun utilisateur**), puis l'API.
- **PostgreSQL Render** 16 : `DATABASE_URL` fournie par Render.
- `NODE_ENV=production` (cookie `Secure`, Render est en HTTPS) avec `DONNEES_FICTIVES=true`, qui autorise le seed fictif sur cet environnement et nulle part ailleurs (D85).
- `JWT_SECRET` et `SEED_MOT_DE_PASSE` (mot de passe des comptes fictifs) sont générés par Render et lisibles dans son tableau de bord : le mot de passe de développement n'est pas utilisé sur une adresse publique.
- `URL_WEB` n'est pas à renseigner : l'API prend `RENDER_EXTERNAL_URL`, fourni par Render. Adresse : https://pilot-dpi-test-pa19.onrender.com (offre gratuite : le service s'endort après 15 minutes sans visite, la base gratuite expire le 16/01/2027).
- E-mails : pas de `SMTP_HOTE`, donc aucun envoi vers l'extérieur ; les notifications restent visibles dans Administration · Notifications (D73).
- Données **fictives uniquement**.

**Règle absolue :** aucune donnée réelle (noms de clients, budgets, comptes rendus) hors des serveurs d'ODS.

## Variables d'environnement (`.env.example`)

```bash
# Base
POSTGRES_PORT=5433                     # port de PostgreSQL sur le poste (dev)
DATABASE_URL=postgresql://pilot:motdepasse@localhost:5433/pilot_dpi

# API
PORT=3000
URL_WEB=http://localhost:5173          # CORS + liens dans les e-mails
JWT_SECRET=                            # 32 caractères minimum
JWT_DUREE=8h
FUSEAU_HORAIRE=Africa/Dakar
SWAGGER_ACTIF=true

# E-mail
SMTP_HOTE=localhost
SMTP_PORT=1025                         # Mailpit en développement
SMTP_UTILISATEUR=
SMTP_MOT_DE_PASSE=
EMAIL_EXPEDITEUR="PILOT DPI <pilot-dpi@ods.sn>"

# Fichiers (PDF des comptes rendus)
STOCKAGE_DOSSIER=/donnees/fichiers

# Premier coordinateur, créé au premier démarrage s'il n'existe aucun utilisateur
ADMIN_EMAIL=
ADMIN_MOT_DE_PASSE_TEMPORAIRE=

# L'API sert aussi le build du web (environnement de test Render uniquement)
SERVIR_WEB=false
DOSSIER_WEB=apps/web/dist

# Web (Vite)
VITE_URL_API=http://localhost:3000/api/v1
```

L'API refuse de démarrer si une variable obligatoire manque ou est invalide (validation Zod au démarrage).

## Production : Docker Compose

Fichiers : `docker-compose.yml`, `docker/api.Dockerfile` (cible `production`), `docker/web.Dockerfile`, `docker/nginx.conf`, `.env.production.example`.

| Service | Image | Rôle |
|---|---|---|
| `postgres` | `postgres:16` | Base, volume `donnees-postgres`, aucun port publié |
| `api` | `docker/api.Dockerfile`, cible `production` : Node 24, dépendances de production, Chromium du système pour les PDF | Applique les migrations (`prisma migrate deploy`) à chaque démarrage, puis démarre ; volume `fichiers` pour les PDF ; aucun port publié |
| `web` | `docker/web.Dockerfile` : build Vite puis Nginx | Sert le web et relaie `/api` vers `api:3000` ; seul port publié (`PORT_WEB`, 80 par défaut) |

- `DATABASE_URL` est construite par `docker-compose.yml` à partir de `POSTGRES_MOT_DE_PASSE` ; les autres variables viennent de `.env` (modèle `.env.production.example`).
- Nginx sert le front et relaie `/api` : une seule origine, donc pas de CORS ni de cookies inter-domaines.
- HTTPS : assuré par le reverse proxy ou le certificat de l'infrastructure ODS. Le cookie de session est réservé à HTTPS en production ; si la VM est servie en HTTP simple sur le réseau interne, mettre `COOKIE_SECURISE=false` (D84).
- L'API n'a pas de port publié ; son état se lit par `docker compose ps` (contrôle de santé sur `/api/v1/sante`).

## Sauvegarde

- `pg_dump` quotidien par une tâche cron sur la VM, avec une conservation de 30 jours.
- Procédure de restauration écrite et **testée une fois** avant la mise en production.
- Le volume `fichiers` (PDF) est inclus dans la sauvegarde.

## Dossier de passation (étape 6)

1. `docker-compose.yml` + `.env.example` commenté
2. `README-deploiement.md` : prérequis (Docker, ports, DNS), installation pas à pas, création du premier coordinateur, mise à jour vers une nouvelle version, sauvegarde et restauration
3. Liste des tâches planifiées et de leurs horaires
4. Contact et procédure en cas d'incident
