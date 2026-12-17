# syntax=docker/dockerfile:1
# =============================================================================
#  PILOT DPI — image du web : build Vite, puis Nginx sert les fichiers et
#  relaie /api vers le service `api` (une seule origine, D30)
# =============================================================================

FROM node:24-bookworm-slim AS construction
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc* ./
COPY apps/web/package.json apps/web/
COPY packages/contrats/package.json packages/contrats/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter web...
COPY tsconfig.base.json ./
COPY packages/contrats packages/contrats
COPY apps/web apps/web
ENV VITE_URL_API=/api/v1
RUN pnpm --filter @pilot-dpi/contrats build && pnpm --filter web build

FROM nginx:1.29-alpine AS production
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construction /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
