/**
 * Routing infrastructure only — registered from `app/routes.ts`.
 * Page UI lives in `app/pages/{public,protected}/`.
 *
 * ```txt
 * routes/
 *   guards/
 *     guest-guard.tsx
 *     auth-guard.tsx
 *     access-guard.tsx
 *     route-loading.tsx
 *
 * Shell layouts: layouts/global/{blank,auth,app}-shell.tsx
 * Access rules:  config/routes.config.ts
 * Global hooks:  hooks/
 * Zustand ops:   ops/   (not lib/store)
 * Layout UI:     components/layout-ui/
 * ```
 */
export type {};
