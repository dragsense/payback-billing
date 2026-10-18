FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ARG NODE_OPTIONS_MAX_OLD_SPACE_SIZE=1536
ENV NODE_OPTIONS=--max-old-space-size=${NODE_OPTIONS_MAX_OLD_SPACE_SIZE}

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* .npmrc ./
COPY website/package.json ./website/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --filter @payback-billing/website --frozen-lockfile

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
# Only this build's env file — the rest of env/ holds other apps' secrets.
COPY ${WEBSITE_ENV_FILE} ./${WEBSITE_ENV_FILE}
RUN pnpm --filter @payback-billing/website build

# The built files only. `release` copies them out for the gateway (with
# `sh`, `find` and `cp`, which busybox has); nothing runs this image.
FROM busybox:1.36 AS runtime
COPY --from=build /app/website/dist /app/website/dist
