# syntax=docker/dockerfile:1
# ==============================================================================
# Stage 1: Build sovereign React 19 + Vite 6 static dApp bundle
# ==============================================================================
FROM node:20-alpine AS builder

ARG HIGGS_VERSION="2.4.0"

WORKDIR /app

# Install deterministic lockfile dependencies
COPY package*.json ./
RUN npm ci

# Copy source code and build production bundle
COPY . .
ENV VITE_APP_VERSION="${HIGGS_VERSION}"
RUN npm run build \
    && rm -rf /app/dist/reports /app/dist/coverage

# ==============================================================================
# Stage 2: Hardened Alpine Runtime (Nginx + Zero-Dependency DIG Relay Gateway)
# ==============================================================================
FROM node:20-alpine AS runtime

ARG HIGGS_VERSION="2.4.0"
ARG HIGGS_GIT_SHA="dev"
ARG HIGGS_BUILD_DATE="unknown"

LABEL org.opencontainers.image.title="HIGGS Sovereign Web3 Social Network dApp" \
      org.opencontainers.image.description="Decentralized Chia DataLayer (DIG) social network, Quarky/dbrain/cbrain/liquidish AI harness, and Rue chia-dao-v1 governance dApp" \
      org.opencontainers.image.version="${HIGGS_VERSION}" \
      org.opencontainers.image.revision="${HIGGS_GIT_SHA}" \
      org.opencontainers.image.created="${HIGGS_BUILD_DATE}" \
      org.opencontainers.image.vendor="HIGGS Network" \
      org.opencontainers.image.source="https://higgs.global"

ENV NODE_ENV="production" \
    HIGGS_APP_VERSION="${HIGGS_VERSION}" \
    HIGGS_GIT_SHA="${HIGGS_GIT_SHA}" \
    HIGGS_REPORTS_DIR="/app/reports"

# Upgrade all Alpine base packages to eliminate OS CVEs and strip unused npm/yarn
# CLI toolchains from runtime (server/server.js is zero-dependency ESM Node.js)
RUN apk update \
    && apk upgrade --no-cache \
    && apk add --no-cache nginx ca-certificates tzdata \
    && rm -rf /var/cache/apk/* \
              /usr/local/lib/node_modules/npm \
              /usr/local/bin/npm \
              /usr/local/bin/npx \
              /opt/yarn*

WORKDIR /app

# Copy gateway server, immutable seed datastores, nginx config, and built SPA
COPY server ./server
RUN rm -rf ./server/certs
COPY data ./seed-data
COPY data ./data
RUN mkdir -p /app/reports /run/nginx \
    && chmod 0750 /app/reports

COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
RUN rm -rf /usr/share/nginx/html/reports /usr/share/nginx/html/coverage \
    && nginx -t

EXPOSE 80 3001

CMD ["sh", "-c", "if [ ! -f /app/data/datastores.json ] && [ -f /app/seed-data/datastores.json ]; then cp /app/seed-data/datastores.json /app/data/datastores.json; fi; node server/server.js & nginx -g 'daemon off;' & wait -n"]
