---
name: feature-module
description: Add or extend a feature end to end in payback-billing — contract, server module, client feature, page. Use when creating a new module/entity or adding endpoints, forms, lists or operations to an existing one.
---

# Adding or extending a feature

Follow `CLAUDE.md`. Work in this order, extending what exists before adding anything.

## 1. Contract — `contracts/src/features/<name>/`
1. Search `contracts/src` for an existing schema/type first.
2. `schema.ts`: entity schema, `create*`, `update*` (usually `.partial()`), `*ListQuerySchema` (`querySchema.extend`). Use `field()` from `lib/field-meta` for form metadata.
3. `enum.ts`: `E*` enums. `interface.ts`: `interface IX extends z.infer<typeof xSchema> {}`. `types.ts`: `T*` payload/query/response types from `z.infer`.
4. `index.ts` re-exports only; add the exports to `features/index.ts`. Restart containers.

## 2. Server — `server/src/modules/<name>/`
1. Entity in `entities/`; service binds it: `this.entity = entityService.bind(XEntity, X_QUERY)`.
2. Register permissions in `onModuleInit` (`permissions.ensureResource(EResource.X, …)`).
3. Controller validates with the contract schema and delegates to the service.
4. Cross-module data: inject that module's service. No `@InjectRepository`; use `entityService.getRepository` if a module import would be circular.
5. `skipTenantScope` only for platform-owned/global rows, with a comment.

## 3. Client — `client/app/features/<name>/`
1. `api.ts` service + `query-keys.ts`.
2. `ops/core.ts` operations; `ops/bundles.ts` groups what a page or section mounts (e.g. subscription activation ops used on business detail live in `business-subscription/ops/bundles.ts`).
3. `form/`, `list/`, `view/` components; feature hooks in `hooks/`. Reuse `components/layout-ui` cards/tables/modals.
4. Export public pieces from `index.ts`; other features import from there.
5. Text via `t()`; add keys to `locales/en.ts` and `locales/ur.ts`.

## 4. Page and routing
- Page in `pages/protected/` mounts the bundle with `OpsProvider` and renders the feature component only.
- Add the route in `config/routes.config.ts`/`level-routes.ts` and nav in `config/nav.config.ts`.

## 5. Verify
Typecheck contracts, server and client from WSL and lint the server (exact commands in `CLAUDE.md`).
