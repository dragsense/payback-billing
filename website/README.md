# Website (`@payback-billing/website`)

Astro + `@astrojs/react` SSG. Served at `/` on the nginx gateway.

```txt
website/
  astro.config.mjs    loads env/website.env
  src/pages/index.astro
```

Gateway: [http://localhost:8088/](http://localhost:8088/)

Env: `env/website.env`. Prefer `pnpm tpl` from the repo root.
