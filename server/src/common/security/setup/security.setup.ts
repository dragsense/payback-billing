import type { INestApplication } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import cookieParser from "cookie-parser";
import compression from "compression";
import hpp from "hpp";
import type { AppConfig, AuthConfig } from "../../../config";
import type { SecuritySkipConfig } from "../../../config/security-skip.config";
import { csrfMiddleware } from "../csrf";
import {
  createHelmetMiddleware,
  permissionsPolicyMiddleware,
} from "./helmet.setup";

/**
 * Trust proxy, Helmet (CSP + headers), HPP, compression, cookies, CSRF.
 * Shape from production Payback bootstrap; paths adapted (no `/api` prefix).
 */
export function setupSecurity(
  app: INestApplication,
  configService: ConfigService,
): void {
  const httpAdapter = app.getHttpAdapter().getInstance();
  // Count the proxies in front (the gateway = 1; add one per CDN/load
  // balancer). `true` would believe any X-Forwarded-For a client sends,
  // letting it pick its own IP for rate limits and logs.
  httpAdapter.set?.("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));

  const appConfig = configService.getOrThrow<AppConfig>("app");
  const auth = configService.getOrThrow<AuthConfig>("auth");
  const skip = configService.getOrThrow<SecuritySkipConfig>("securitySkip");
  const isProduction = appConfig.environment === "production";

  app.use(
    createHelmetMiddleware({
      isProduction,
      corsOrigins: appConfig.corsOrigins,
    }),
  );
  app.use(permissionsPolicyMiddleware);
  app.use(hpp());
  app.use(compression());

  app.use(cookieParser(auth.cookieSecret || undefined));
  app.use(
    csrfMiddleware({
      enabled: auth.csrfEnabled,
      cookieSecret: auth.cookieSecret || undefined,
      secure: auth.cookieSecure,
      publicServerPath: auth.publicServerPath,
      skipPaths: skip.csrfSkipPaths,
      protectedPaths: skip.csrfProtectedPaths,
    }),
  );

  httpAdapter.disable?.("x-powered-by");
}
