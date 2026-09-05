import { registerAs } from "@nestjs/config";

export type AppConfig = {
  environment: string;
  /** Display name used in emails / branding. */
  name: string;
  serviceName: string;
  /** Public app URL (email links, footer). */
  appUrl: string;
  /** Bind address (default 0.0.0.0). */
  host?: string;
  port: number;
  logDir: string;
  corsOrigins: string[];
  /** When false, Scalar / OpenAPI UI is not mounted. */
  apiDocsEnabled: boolean;
  /** When false, platform owner / default business seeds no-op. */
  seedEnabled: boolean;
  /** Optional SPA directory when Nest serves the built client (`CLIENT_STATIC_DIR`). */
  clientStaticDir?: string;
  /** Gateway prefix in front of Nest (`/server` → `/server/api`, `/server/api/docs`). */
  publicServerPath: string;
};

export default registerAs(
  "app",
  (): AppConfig => {
    const environment = process.env.NODE_ENV || "development";
    const corsOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:8088")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);

    return {
      environment,
      name: process.env.APP_NAME || "Payback Billing",
      serviceName: process.env.SERVICE_NAME || "payback-billing-server",
      appUrl:
        process.env.APP_URL ||
        `${corsOrigins[0] ?? "http://localhost:8088"}/app`,
      host: process.env.HOST || "0.0.0.0",
      port: Number(process.env.PORT ?? 3000),
      logDir: process.env.LOG_DIR || "logs",
      corsOrigins,
      apiDocsEnabled:
        process.env.API_DOCS_ENABLED !== undefined
          ? process.env.API_DOCS_ENABLED === "true"
          : environment !== "production",
      seedEnabled:
        process.env.SEED_ENABLED === undefined
          ? true
          : process.env.SEED_ENABLED === "true",
      clientStaticDir: process.env.CLIENT_STATIC_DIR || undefined,
      publicServerPath:
        (process.env.PUBLIC_SERVER_PATH || "/server").replace(/\/$/, "") ||
        "/server",
    };
  },
);
