FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ARG NODE_OPTIONS_MAX_OLD_SPACE_SIZE=1536
ENV NODE_OPTIONS=--max-old-space-size=${NODE_OPTIONS_MAX_OLD_SPACE_SIZE}

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY contracts/package.json ./contracts/
COPY server/package.json ./server/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --filter @payback-billing/server... --frozen-lockfile

FROM base AS dev
ENV NODE_ENV=development
ENV ENV_FILE=/app/env/server.env
RUN mkdir -p /app/env /app/logs
EXPOSE 3000
CMD ["pnpm", "--filter", "@payback-billing/server", "dev"]

FROM deps AS build
ENV NODE_ENV=production
COPY contracts ./contracts
COPY server ./server
RUN pnpm --filter @payback-billing/server build
# Production dependencies only (no Nest CLI, TypeScript, linters, test
# tools). contracts is bundled into dist by webpack, so it is not needed.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm --filter @payback-billing/server deploy --prod /out

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV ENV_FILE=/app/env/server.env
RUN mkdir -p /app/logs /app/env /app/client-static
# At /app/node_modules — the migrate command runs /app/node_modules/typeorm/cli.js.
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /app/server/dist ./server/dist
# Files read at runtime (FBR logo, import template) — not part of the bundle.
COPY --from=build /app/server/src/assets ./server/dist/assets
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/package.json ./package.json
EXPOSE 3000
CMD ["node", "server/dist/main.js"]