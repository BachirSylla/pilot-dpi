# 08 — Déploiement

## Les trois environnements

| Environnement | Où | Données | Rôle |
|---|---|---|---|
| **Développement** | Poste du développeur, `docker-compose.dev.yml` (PostgreSQL 16 + Mailpit) | Seed fictif | Coder et tester |
| **Test (démonstration)** | **Render** : un seul Web Service (NestJS sert l'API et le build du web) + une base PostgreSQL Render | **Fictives uniquement** | Montrer l'application, faire tester l'équipe |
| **Production** | VM interne d'ODS, `docker-compose.yml` | Réelles | Utilisation quotidienne. Déployée par le responsable technique, pas par le développeur. |

**Pourquoi un seul service Render pour le test ?** Un serveur NestJS permanent fait tourner les tâches planifiées (rappels, alertes, file d'e-mails), ce que des fonctions à la demande comme Vercel ne permettent pas. Servir le web depuis NestJS donne une seule origine, comme en production derrière Nginx : pas de CORS ni de cookies inter-domaines, et un seul service à déployer.

**Ce choix ne concerne que l'environnement de test.** La production reste sur la VM interne d'ODS avec `docker-compose.yml` (Nginx sert le web et relaie `/api` vers l'API).

### Environnement de test sur Render (à mettre en place à l'étape 6)

- **Web Service** Node : build `pnpm install && pnpm build`, démarrage `prisma migrate deploy` puis `node apps/api/dist/main.js`.
- En test seulement, l'API sert `apps/web/dist` quand `SERVIR_WEB=true` (dossier modifiable par `DOSSIER_WEB`) ; toutes les routes `GET` hors `/api` renvoient `index.html`. Prêt depuis l'étape 1 (D41). En production, cette option reste désactivée.
- **PostgreSQL Render** : `DATABASE_URL` fournie par Render. Le script `contraintes_et_historique.sql` s'applique par les migrations, comme ailleurs.
- `VITE_URL_API=/api/v1` (même origine), `URL_WEB` = URL du service Render.
- E-mails : pas d'envoi réel vers l'extérieur ; SMTP de test ou envoi désactivé.
- Données **fictives uniquement** (seed).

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

```yaml
# docker-compose.yml (à finaliser à l'étape 6)
services:
  postgres:
    image: postgres:16
    volumes: [donnees-postgres:/var/lib/postgresql/data]
    environment: { POSTGRES_DB: pilot_dpi, POSTGRES_USER: pilot, POSTGRES_PASSWORD: ${POSTGRES_MOT_DE_PASSE} }
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U pilot"], interval: 10s }
    restart: unless-stopped

  api:
    build: { context: ., dockerfile: docker/api.Dockerfile }   # Node + Chromium (Puppeteer)
    env_file: .env
    depends_on: { postgres: { condition: service_healthy } }
    volumes: [fichiers:/donnees/fichiers]
    command: sh -c "npx prisma migrate deploy && node dist/main.js"
    restart: unless-stopped

  web:
    build: { context: ., dockerfile: docker/web.Dockerfile }   # build Vite puis Nginx
    ports: ["80:80"]                                           # Nginx sert le web et relaie /api vers api:3000
    depends_on: [api]
    restart: unless-stopped

volumes: { donnees-postgres: {}, fichiers: {} }
```

- Les migrations s'appliquent automatiquement au démarrage de l'API (`prisma migrate deploy`).
- Nginx sert le front et relaie `/api` vers l'API : une seule origine, donc pas de problème de CORS ni de cookies en production.
- HTTPS : assuré par le reverse proxy ou le certificat existant de l'infrastructure ODS (à voir avec le responsable).

## Sauvegarde

- `pg_dump` quotidien par une tâche cron sur la VM, avec une conservation de 30 jours.
- Procédure de restauration écrite et **testée une fois** avant la mise en production.
- Le volume `fichiers` (PDF) est inclus dans la sauvegarde.

## Dossier de passation (étape 6)

1. `docker-compose.yml` + `.env.example` commenté
2. `README-deploiement.md` : prérequis (Docker, ports, DNS), installation pas à pas, création du premier coordinateur, mise à jour vers une nouvelle version, sauvegarde et restauration
3. Liste des tâches planifiées et de leurs horaires
4. Contact et procédure en cas d'incident
