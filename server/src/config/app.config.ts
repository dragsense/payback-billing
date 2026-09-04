import { registerAs } from "@nestjs/config";

export type AppConfig = {
  environment: string;
  serviceName: string;
  port: number;
  logDir: string;
  /** When false, Scalar / OpenAPI UI is not mounted. */
  apiDocsEnabled: boolean;
  /** Gateway prefix in front of Nest (`/server` → `/server/docs`). */
  publicServerPath: string;
};

export default registerAs(
  "app",
  (): AppConfig => {
    const environment = process.env.NODE_ENV || "development";
    return {
      environment,
      serviceName: process.env.SERVICE_NAME || "payback-billing-server",
      port: Number(process.env.PORT ?? 3000),
      logDir: process.env.LOG_DIR || "logs",
      apiDocsEnabled:
        process.env.API_DOCS_ENABLED !== undefined
          ? process.env.API_DOCS_ENABLED === "true"
          : environment !== "production",
      publicServerPath:
        (process.env.PUBLIC_SERVER_PATH || "/server").replace(/\/$/, "") ||
        "/server",
    };
  },
);
