import { registerAs } from "@nestjs/config";

export type McpConfig = {
  port: number;
  /** Nest origin (health is GET /health, no /api prefix yet). */
  apiBaseUrl: string;
  apiKey?: string;
  name: string;
  version: string;
};

export default registerAs(
  "mcp",
  (): McpConfig => ({
    port: Number(process.env.MCP_PORT ?? 4000),
    apiBaseUrl: process.env.MCP_API_BASE_URL ?? "http://localhost:8088/server/api",
    apiKey: process.env.MCP_API_KEY || undefined,
    name: process.env.MCP_SERVER_NAME ?? "payback-billing-mcp",
    version: process.env.MCP_SERVER_VERSION ?? "0.1.0",
  }),
);
