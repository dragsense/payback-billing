# Server (`@payback-billing/server`)

NestJS API. No global `/api` prefix. Webpack bundles `@payback-billing/contracts` from source.

```txt
server/src/
  load-env.ts           env/server.env
  main.ts
  app.module.ts
  health.controller.ts  GET /health → IHealth
```

Gateway: [http://localhost:8088/server/health](http://localhost:8088/server/health) · Scalar: [http://localhost:8088/server/docs](http://localhost:8088/server/docs)

OpenAPI UI is Scalar at `/docs` (not Swagger UI). Disable with `API_DOCS_ENABLED=false`.

Env: `env/server.env`. Prefer `pnpm tpl` from the repo root.
