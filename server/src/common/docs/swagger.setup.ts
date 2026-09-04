import type { INestApplication } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { apiReference } from "@scalar/nestjs-api-reference";
import type { AppConfig } from "../../config";
import type { ScalarConfig } from "../../config/scalar.config";
import type { AppLoggerService } from "../logging";

/**
 * Mount Scalar OpenAPI UI at `/docs` (no Nest global `/api` prefix).
 * Gateway: `/server/docs`.
 */
export function setupApiDocumentation(
  app: INestApplication,
  configService: ConfigService,
  logger: AppLoggerService,
): void {
  const appConfig = configService.get<AppConfig>("app");
  if (!appConfig?.apiDocsEnabled) return;

  const scalar = configService.get<ScalarConfig>("scalar");
  const title = scalar?.title || "Payback Billing API";
  const description =
    scalar?.description || "Payback Billing API with shared Zod contracts";
  const port = appConfig.port ?? 3000;
  const publicServerPath = appConfig.publicServerPath || "/server";

  const config = new DocumentBuilder()
    .setTitle(title)
    .setDescription(description)
    .setVersion("0.1.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Session JWT (cookie or Authorization: Bearer).",
        in: "header",
      },
      "access-token",
    )
    .addCookieAuth("access_token", {
      type: "apiKey",
      in: "cookie",
      name: "access_token",
    })
    .addServer(publicServerPath, "Gateway")
    .build();

  const document = SwaggerModule.createDocument(app, config);

  app.use(
    "/docs",
    apiReference({
      content: document,
      title,
      theme: (scalar?.theme || "kepler") as "kepler",
      layout: (scalar?.layout || "modern") as "modern",
      showSidebar: scalar?.showSidebar ?? true,
      hideDownloadButton: scalar?.hideDownloadButton ?? false,
      hideTestRequestButton: scalar?.hideTryItPanel ?? false,
    }),
  );

  const httpAdapter = app.getHttpAdapter();
  if (httpAdapter.getType() === "express") {
    const instance = httpAdapter.getInstance();
    instance.get(
      "/docs-json",
      (
        _req: unknown,
        res: {
          setHeader: (k: string, v: string) => void;
          send: (b: unknown) => void;
        },
      ) => {
        res.setHeader("Content-Type", "application/json");
        res.send(document);
      },
    );
  }

  logger.log(
    `Scalar API docs: http://localhost:${port}/docs (gateway ${publicServerPath}/docs)`,
    "Docs",
  );
  logger.log(
    `OpenAPI JSON: http://localhost:${port}/docs-json`,
    "Docs",
  );
}
