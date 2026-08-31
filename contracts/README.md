# Contracts (`@payback-billing/contracts`)

Shared `I*` / `E*` / `T*` types. **Source-only** — `exports` → `src/index.ts`. No `dist`. Vite and Nest webpack compile this package.

```txt
contracts/src/
  index.ts
  common/
    interface.ts    IMessageResponse, IPaginationMeta, IPaginatedResponse
  features/
    health/
      interface.ts  IHealth
```

Interfaces live in `features/<name>/interface.ts`. Server and client import `@payback-billing/contracts`. MCP does not depend on this package.
