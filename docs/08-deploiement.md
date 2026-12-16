# 08 — Déploiement

## Les trois environnements

| Environnement | Où | Données | Rôle |
|---|---|---|---|
| **Développement** | Poste du développeur, `docker-compose.dev.yml` (PostgreSQL 16 + Mailpit) | Seed fictif | Coder et tester |
| **Test (démonstration)** | Web sur **Vercel** ; API + PostgreSQL sur **Render** (ou Railway) | **Fictives uniquement** | Montrer l'application, faire tester l'équipe |
| **Production** | VM interne d'ODS, `docker-compose.yml` | Réelles | Utilisation quotidienne. Déployée par le responsable technique, pas par le développeur. |

**Pourquoi pas tout sur Vercel ?** Vercel exécute le code par petites fonctions à la demande. Il n'y a pas de serveur NestJS permanent, donc les tâches planifiées (rappels, alertes, file d'e-mails) ne tourneraient pas. Vercel n'héberge pas non plus PostgreSQL.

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
