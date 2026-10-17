FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ARG NODE_OPTIONS_MAX_OLD_SPACE_SIZE=1536
ENV NODE_OPTIONS=--max-old-space-size=${NODE_OPTIONS_MAX_OLD_SPACE_SIZE}

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY contracts/package.json ./contracts/
COPY client/package.json ./client/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --filter @payback-billing/client... --frozen-lockfile || \
    pnpm install --filter @payback-billing/client...

FROM base AS dev
ENV NODE_ENV=development
EXPOSE 5173
CMD ["pnpm", "--filter", "@payback-billing/client", "dev"]

FROM deps AS build
ENV NODE_ENV=production
ARG CLIENT_ENV_FILE=env/client.env
# vite.config reads ENV_FILE — bakes this environment's VITE_* values in.
ENV ENV_FILE=/app/${CLIENT_ENV_FILE}
COPY contracts ./contracts
COPY client ./client
COPY env ./env
RUN pnpm --filter @payback-billing/client build

FROM build AS runtime
