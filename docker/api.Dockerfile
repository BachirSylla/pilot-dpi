# syntax=docker/dockerfile:1
# =============================================================================
#  PILOT DPI — image de l'API (NestJS) avec Chromium pour les PDF (Puppeteer)
#  Cibles :
#   - production  : API seule, dépendances de production (docker-compose.yml)
#   - test-render : API + build du web servi par l'API, seed fictif (D30, D85)
# =============================================================================

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    # Chromium vient du système, pas du téléchargement de Puppeteer
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    TZ=Africa/Dakar
RUN corepack enable
WORKDIR /app

# --- Construction : tout le monorepo -----------------------------------------
FROM base AS construction
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc* ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contrats/package.json packages/contrats/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
# Le web parle à l'API sur la même origine (Nginx en production, l'API elle-même sur Render)
ENV VITE_URL_API=/api/v1
RUN pnpm build

# --- Exécution : Chromium, polices et outils système -------------------------
FROM base AS execution
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=3000 \
    STOCKAGE_DOSSIER=/donnees/fichiers
RUN mkdir -p /donnees/fichiers && chown -R node:node /donnees
EXPOSE 3000

# --- Production : dépendances de production seulement ------------------------
FROM execution AS production
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc* ./
COPY apps/api/package.json apps/api/
COPY packages/contrats/package.json packages/contrats/
# Sans dépendances de développement : le hook Husky (prepare) n'a rien à faire ici
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    npm pkg delete scripts.prepare \
 && pnpm install --frozen-lockfile --prod --filter api... \
 && chown -R node:node /app
COPY --from=construction --chown=node:node /app/packages/contrats/dist packages/contrats/dist
COPY --from=construction --chown=node:node /app/apps/api/dist apps/api/dist
COPY --from=construction --chown=node:node /app/apps/api/prisma apps/api/prisma
COPY --from=construction --chown=node:node /app/apps/api/prisma.config.ts apps/api/
USER node
WORKDIR /app/apps/api
# Les migrations s'appliquent à chaque démarrage, puis l'API démarre
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && exec node dist/main.js"]

# --- Test (Render) : l'API sert le web ; seed fictif si la base est vide --------
# Doit rester la DERNIÈRE étape : Render construit l'étape finale (pas de cible possible)
FROM execution AS test-render
COPY --from=construction --chown=node:node /app /app
ENV SERVIR_WEB=true \
    DONNEES_FICTIVES=true
USER node
WORKDIR /app/apps/api
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm run seed:si-vide && exec node dist/main.js"]
