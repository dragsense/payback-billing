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
    pnpm install --filter @payback-billing/client... --frozen-lockfile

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
# Only this build's env file — the rest of env/ holds other apps' secrets.
COPY ${CLIENT_ENV_FILE} ./${CLIENT_ENV_FILE}
RUN pnpm --filter @payback-billing/client build

# The built files only. `release` copies them out for the gateway (with
# `sh`, `find` and `cp`, which busybox has); nothing runs this image.
FROM busybox:1.36 AS runtime
COPY --from=build /app/client/build/client /app/client/build/client
