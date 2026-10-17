FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ARG NODE_OPTIONS_MAX_OLD_SPACE_SIZE=1536
ENV NODE_OPTIONS=--max-old-space-size=${NODE_OPTIONS_MAX_OLD_SPACE_SIZE}

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY website/package.json ./website/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --filter @payback-billing/website --frozen-lockfile || \
    pnpm install --filter @payback-billing/website

FROM base AS dev
ENV NODE_ENV=development
EXPOSE 4321
CMD ["pnpm", "--filter", "@payback-billing/website", "dev"]

FROM deps AS build
ARG WEBSITE_ENV_FILE=env/website.env
# astro.config reads ENV_FILE — bakes this environment's values in.
ENV ENV_FILE=/app/${WEBSITE_ENV_FILE}
ENV NODE_ENV=production
COPY website ./website
COPY env ./env
RUN pnpm --filter @payback-billing/website build

FROM build AS runtime
