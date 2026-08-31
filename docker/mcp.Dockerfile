FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ARG NODE_OPTIONS_MAX_OLD_SPACE_SIZE=1536
ENV NODE_OPTIONS=--max-old-space-size=${NODE_OPTIONS_MAX_OLD_SPACE_SIZE}

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY mcp/package.json ./mcp/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --filter @payback-billing/mcp --frozen-lockfile || \
    pnpm install --filter @payback-billing/mcp

FROM base AS dev
ENV NODE_ENV=development
EXPOSE 4000
CMD ["pnpm", "--filter", "@payback-billing/mcp", "dev"]

FROM deps AS build
ENV NODE_ENV=production
COPY mcp ./mcp
RUN pnpm --filter @payback-billing/mcp build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/mcp/dist ./mcp/dist
COPY --from=build /app/mcp/package.json ./mcp/package.json
COPY --from=build /app/package.json ./package.json
EXPOSE 4000
CMD ["node", "mcp/dist/main.js"]
