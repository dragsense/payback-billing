# MCP (`@payback-billing/mcp`)

NestJS MCP server. HTTP behind nginx `/mcp/` and `--stdio`. Calls Nest through `common/api` (no contracts package).

Gateway rewrites `/mcp/` → `/`, so the controller is `@Controller()` at the container root.

## Code

```txt
mcp/src/
  load-env.ts                 env/mcp.env (override)
  main.ts                     HTTP listen, or `--stdio`
  app.module.ts
  config/                     MCP_PORT, MCP_API_BASE_URL, MCP_API_KEY
  common/
    api/                      ApiClient, BaseApiService
    mcp/                      McpRegistrar, textResult / jsonResult
  modules/
    transport/                HTTP + McpRegistryService (connects tools)
    platform/
      tools/                  hello, server_info
      resources/              payback-billing://info, ://status
      prompts/                summarize
    health/
      api/                    HealthApiService → GET /health
      tools/                  api_health
```

Add a Nest feature later as `modules/<name>/api` + `tools/` (same idea as the client `features/<name>/api.ts`).

## Tools / resources / prompts

| Kind | Name | What |
|---|---|---|
| Tool | `api_health` | Nest `GET /health` via `MCP_API_BASE_URL` |
| Tool | `hello` | Text hello |
| Tool | `server_info` | MCP metadata JSON |
| Resource | `payback-billing://info` | name, version, `apiBaseUrl` |
| Resource | `payback-billing://status` | uptime / memory |
| Prompt | `summarize` | Summarize `text` |

## Env (`env/mcp.env`)

| Variable | Purpose |
|---|---|
| `MCP_PORT` | HTTP port (compose: `MCP_INTERNAL`, default `4000`) |
| `MCP_API_BASE_URL` | Nest origin. Host: `http://localhost:8088/server`. Compose: `http://server:3000` |
| `MCP_API_KEY` | Optional `x-api-key` |
| `MCP_SERVER_NAME` | MCP server name |
| `MCP_SERVER_VERSION` | Version |

Host URL: [http://localhost:8088/mcp/](http://localhost:8088/mcp/) (only gateway `:8088` is published). Browser GET returns JSON info. MCP clients **POST** JSON-RPC (stateless Streamable HTTP).

```bash
pnpm --filter @payback-billing/mcp dev
pnpm --filter @payback-billing/mcp start:stdio
```
