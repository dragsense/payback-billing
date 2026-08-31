import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";

function logEnvironment(level: "info" | "warn", message: string): void {
  process.stdout.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      service: process.env.SERVICE_NAME ?? "payback-billing-mcp",
      context: "Environment",
      message,
    })}\n`,
  );
}

/**
 * Load env from a mounted file at process start.
 * Process/compose env wins (Docker `MCP_API_BASE_URL=http://server:3000`);
 * the file fills keys that are not already set (host / stdio).
 */
export function loadEnv(): string | null {
  const candidates = [
    process.env.ENV_FILE,
    "/app/env/mcp.env",
    resolve(process.cwd(), "../../env/mcp.env"),
    resolve(process.cwd(), "../env/mcp.env"),
    resolve(process.cwd(), "env/mcp.env"),
    resolve(process.cwd(), ".env"),
  ].filter((p): p is string => Boolean(p));

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    // Compose/process env wins (e.g. MCP_API_BASE_URL=http://server:3000). File fills the rest.
    loadDotenv({ path: filePath, override: false });
    logEnvironment("info", `loaded ${filePath}`);
    return filePath;
  }

  logEnvironment("warn", "no env file found; using process environment only");
  return null;
}

loadEnv();
