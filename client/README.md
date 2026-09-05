# Client (`@payback-billing/client`)

React Router v7 SPA. `basename` `/app`. Browser `fetch` to Nest through nginx (`VITE_API_URL=/server/api`). Auth via cookies + CSRF.

```txt
client/app/
  lib/api/
    http.ts           apiRequest, buildApiUrl
    query-params.ts
    base-service.ts   get / getAll / getSingle / post / put / patch / delete
  features/health/    HealthService extends BaseService → GET /health
  routes/home.tsx     shows health line
```

Extra URL on `BaseService` is `path` (not an assumed id).

Gateway: [http://localhost:8088/app/](http://localhost:8088/app/)

Env: `env/client.env`. Prefer `pnpm tpl` from the repo root.
