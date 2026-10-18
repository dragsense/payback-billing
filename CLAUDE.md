# payback-billing

pnpm monorepo: `contracts` (shared zod + types), `server` (NestJS + TypeORM), `client` (React Router + React Query + Zustand ops), `website`, `mcp`. Dev runs in Docker via `pnpm start` (`cli/index.mjs`).

## Working rules
- Commit straight to `staging`; never create branches.
- No migrations or backfills unless asked.
- Typecheck from a WSL shell (not Windows `tsc`, not `npx` — it hangs), in each of `contracts`, `server`, `client`:
  `node node_modules/typescript/bin/tsc --noEmit --incremental false` (client: run `./node_modules/.bin/react-router typegen` first).
  `--incremental false` avoids the root-owned `.cache` buildinfo. Server lint: `./node_modules/.bin/oxlint src/`.
  Restart the server/client containers after editing `contracts`.
- Before adding anything, search for an existing contract, helper, hook, component or service that already does it. Extend it rather than adding a parallel one.

## Contracts (`contracts/src`)
- One folder per feature under `features/<name>/`: `enum.ts`, `schema.ts`, `interface.ts`, `types.ts`, `index.ts` (barrel only). Omit files a feature doesn't need; never put definitions in `index.ts`. Re-export from `features/index.ts`.
- Shared across features: `common/` (`IMessageResponse`, `IPaginatedResponse`, `querySchema`, `timestampSchema`), `lib/` (pure helpers used by both sides), `constants/`.
- Naming: enums `E*`, interfaces `I*` (response/entity shapes), types `T*` (payloads, queries, unions).
- Derive from schemas: `interface IX extends z.infer<typeof xSchema> {}`, `type TCreateXData = z.infer<typeof createXSchema>`. Hand-write a type only when no schema describes it (e.g. a response union).
- A shape used by both client and server lives here. Side-specific shapes stay local.

## Client (`client/app`)
- `features/<name>/`: `api.ts` (service class over the API client), `query-keys.ts`, `ops/` (`core.ts` operations, `bundles.ts` grouped ops a page/section mounts), `form/`, `list/`, `view/`, `hooks/`, `index.ts`. Import other features through their `index.ts`, not deep paths.
- Pages (`pages/protected/*.tsx`) only compose: mount an ops bundle via `OpsProvider` and render feature components. No API calls, queries or business logic in pages.
- Shared UI: `components/ui` (primitives), `components/layout-ui` (cards — `StatCard`, `DetailStat`, `Panel` — tables, modals, timeline, empty states), `components/form-ui`, `components/credential-modal`. Reuse these before writing a new card or dialog.
- Hooks: feature hooks in the feature; general hooks in `hooks/`. Helpers used by several features in `lib/` (e.g. `lib/allocation-drafts.ts`); helpers shared with the server in `contracts/src/lib`.
- Routes and nav come from `config/routes.config.ts`, `nav.config.ts`, `level-routes.ts`. Never hardcode paths.
- All user-facing text goes through `t()` from `useI18n()`; add keys to both `locales/en.ts` and `locales/ur.ts` (`ur` is typed against `en`). Reuse `common.*` keys. Exception: route `meta()` titles (no hooks there).
- Local frontend types (props, drafts, configs) use plain PascalCase; types that mirror an API entity use the contract prefixes (e.g. `TBillingWithDetails`).

## Server (`server/src`)
- Module per feature in `modules/<name>/` (`*.module.ts`, `*.controller.ts`, `*.service.ts`, `entities/`, `services/`). Business logic lives in services; controllers stay thin.
- Data access goes through `EntityService.bind(Entity, QUERY_CONFIG)` (`common/database`). It applies tenant routing, ACL `access` and soft delete. For raw TypeORM, use `entityService.getRepository(Entity)` (tenant-routed). Do not use `@InjectRepository`.
- Need another module's data? Call that module's service (add a narrow read method if missing). If importing the module would be circular, use `entityService.getRepository` rather than `forwardRef`.
- `skipTenantScope: true` / `access: []` only for platform-owned or global data (lookup catalogs, business subscriptions, api keys, permissions). Keep a comment saying why. Never use them to get past an authorization check.
- Accepted exception: `dashboards/platform-owner` reads platform-wide aggregates with injected repositories.
- Validate with the contract schema; don't redeclare DTOs a contract already defines.

## Keeping it clean
- No single-use wrappers or re-export aliases that only rename something.
- Before deleting a file, script or export, grep for its users (including `cli/`, `docker/`, `deploy/`, README). `scripts/*.mjs` are used by `cli/`.
- Don't commit plans or review notes to the root; `plans/` is gitignored.
