import "./load-env";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { RequestContextMiddleware } from "./common/context";
import { setupApiDocumentation } from "./common/docs";
import { AppLoggerService, HttpLoggingMiddleware } from "./common/logging";
import { csrfMiddleware } from "./common/security";
import type { AppConfig, AuthConfig } from "./config";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const logger = app.get(AppLoggerService);
  app.useLogger(logger);

  const auth = config.getOrThrow<AuthConfig>("auth");
  const appCfg = config.getOrThrow<AppConfig>("app");

  app.use(cookieParser(auth.cookieSecret || undefined));
  app.use(
    csrfMiddleware({
      enabled: auth.csrfEnabled,
      cookieSecret: auth.cookieSecret || undefined,
      secure: auth.cookieSecure,
      publicServerPath: auth.publicServerPath,
    }),
  );

  const requestContext = app.get(RequestContextMiddleware);
  const httpLogging = app.get(HttpLoggingMiddleware);
  app.use(requestContext.use.bind(requestContext));
  app.use(httpLogging.use.bind(httpLogging));

  setupApiDocumentation(app, config, logger);

  await app.listen(appCfg.port);
  logger.log(`Listening on port ${appCfg.port}`, "Bootstrap");
}

void bootstrap();
