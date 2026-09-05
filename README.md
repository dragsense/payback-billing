# payback-billing

Contracts-first monorepo: Nest API, React Router app, Astro website, shared contracts, MCP, Docker gateway.

## Package map

```txt
payback-billing/
  contracts/     Shared I* / E* / T* types (source-only; Vite + Nest compile src)
    src/
      common/      pagination, message
      features/    health/interface.ts, …
  server/        NestJS API (`GET /health`)
  client/        React Router v7 SPA (`basename` `/app`)
    app/
      lib/api/     fetch + BaseService
      features/    health API client
      routes/      home
  website/       Astro SSG landing
  mcp/           Nest MCP (HTTP + stdio) over Nest APIs — see mcp/README.md
  cli/           `pnpm tpl` / bootstrap / remote
  docker/        compose.yml + environments.json + nginx gateway
  deploy/        hosts.json (SSH)
  env/           Runtime secrets (gitignored). Local `env/*.env`; remote `env/<host>/*.env`
  scripts/       Deploy + docker-env loader
```

## Local URLs

Only the **gateway** is published on the host (default `:8088`). Everything else is Docker-internal.

| URL | Service |
|---|---|
| http://localhost:8088/ | Website |
| http://localhost:8088/app/ | Client |
| http://localhost:8088/server/api/health | Server |
| http://localhost:8088/server/api/docs | Scalar API docs |
| http://localhost:8088/mcp | MCP |
| http://localhost:8088/mailpit/ | Mailpit |

```bash
pnpm tpl                   # menu: bootstrap / start / stop / remote / …
pnpm tpl start             # skip menu
pnpm remote                # deploy + SSH host control
```

Do **not** use `pnpm setup`, `pnpm restart`, `pnpm pkg`, or `pnpm deploy` (reserved). Use `pnpm bootstrap`, `pnpm reload`, `pnpm add-pkg`, `pnpm remote`.

**Watch (server / client / website / mcp):** compose defaults to **native FS events** (`CHOKIDAR_USEPOLLING=false`). If create/edit/delete is missed under Docker Desktop / WSL, set `CHOKIDAR_USEPOLLING=true` / `WATCHPACK_POLLING=true` in `env/docker.env`. Client HMR uses the gateway port (`GATEWAY_EXPOSE`, default `8088`).

## Packages

| Package | Role |
|---|---|
| **website** | Public landing |
| **client** | Product app (browser `fetch` to `/server`) |
| **server** | REST. No global `/api` prefix yet |
| **contracts** | Shared shapes (`IHealth`, `IPaginatedResponse`, …) |
| **mcp** | Agent tools wrapping Nest (`/mcp` + stdio). No contracts dep |

## Env

Each app reads `env/<app>.env`. Compose sets `ENV_FILE`. Host access is always the nginx path on `GATEWAY_EXPOSE` (8088).

| Variable | Path |
|---|---|
| `VITE_API_URL` | `/server/api` → `http://localhost:8088/server/api/health` |
| `MCP_API_BASE_URL` | Host: `http://localhost:8088/server`. Compose: `http://server:3000` |

Package READMEs: [client](client/README.md) · [server](server/README.md) · [website](website/README.md) · [mcp](mcp/README.md) · [contracts](contracts/README.md)
