# Guitarra em produção: build do app + servidor Node sem dependências (server/prod.ts).
#   docker compose up -d --build

# --- build: instala tudo e gera dist/ ---
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.18.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# --- final: só o que o servidor precisa ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DADOS_DIR=/data
COPY --from=build /app/dist ./dist
COPY server/app.ts server/contas.ts server/contas-cli.ts server/dados-api.ts server/email.ts server/repertorio-api.ts server/prod.ts ./server/
COPY src/features/progressions/validation.ts ./src/features/progressions/
COPY src/features/repertorio/validation.ts ./src/features/repertorio/
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "server/prod.ts"]
