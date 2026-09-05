import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { setupMiddleware, setupStaticAssets } from "./common/app-setup";
import { setupApiDocumentation } from "./common/docs";
import { AppLoggerService } from "./common/logging";
import { setupCors, setupSecurity } from "./common/security";
import type { AppConfig } from "./config";

export async function startApplication(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  const config = app.get(ConfigService);
  const logger = app.get(AppLoggerService);
  app.useLogger(logger);

  setupCors(app, config);
  setupMiddleware(app);
  setupSecurity(app, config);
  app.setGlobalPrefix("api");
  setupApiDocumentation(app, config, logger);
  setupStaticAssets(app, config, logger);

  const appConfig = config.getOrThrow<AppConfig>("app");
  app.enableShutdownHooks();
  await app.listen(appConfig.port);
  logger.log(
    `API http://localhost:${appConfig.port}/api (gateway ${appConfig.publicServerPath}/api)`,
    "Bootstrap",
  );
}
