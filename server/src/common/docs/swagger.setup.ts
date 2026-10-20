import type { INestApplication } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { apiReference } from "@scalar/nestjs-api-reference";
import type { AppConfig } from "../../config";
import type { ScalarConfig } from "../../config/scalar.config";
import type { AppLoggerService } from "../logging";
import { setApiKeyReference } from "./api-key-reference";

/**
 * Mount Scalar OpenAPI UI at `/api/docs`.
 * Gateway: `/server/api/docs`. Nest global prefix is `api`.
 * Try-it uses API key (`X-Api-Key` / Bearer with prefix), not session cookies.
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
  const publicApiPath = `${appConfig.publicServerPath || "/server"}/api`;

  const config = new DocumentBuilder()
    .setTitle(title)
    .setDescription(description)
    .setVersion("0.1.0")
    .addApiKey(
      {
        type: "apiKey",
        name: "X-Api-Key",
        in: "header",
        description:
          "User API key (`tk_…`). Preferred for Scalar Try Request / machine clients.",
      },
      "api-key",
    )
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "API key or JWT",
        description:
          "API key (`tk_…`) or session JWT. Prefer X-Api-Key for API keys.",
        in: "header",
      },
      "access-token",
    )
    .addServer(publicApiPath, "Gateway API")
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    ignoreGlobalPrefix: true,
  });
  setApiKeyReference(document, { title, description });

  if (!appConfig?.apiDocsEnabled) return;

  app.use(
    "/api/docs",
    apiReference({
      content: document,
      title,
      theme: (scalar?.theme || "kepler") as "kepler",
      layout: (scalar?.layout || "modern") as "modern",
      showSidebar: scalar?.showSidebar ?? true,
      hideDownloadButton: scalar?.hideDownloadButton ?? false,
      hideTestRequestButton: scalar?.hideTryItPanel ?? false,
      meta: {
        description,
      },
      authentication: {
        preferredSecurityScheme: "api-key",
      },
    } as Parameters<typeof apiReference>[0]),
  );

  SwaggerModule.setup("api/swagger-docs", app, document);

  const httpAdapter = app.getHttpAdapter();
  if (httpAdapter.getType() === "express") {
    const instance = httpAdapter.getInstance();
    instance.get(
      "/api/docs-json",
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
    `Scalar API docs: http://localhost:${port}/api/docs (gateway ${publicApiPath}/docs)`,
    "Docs",
  );
  logger.log(
    `OpenAPI JSON: http://localhost:${port}/api/docs-json`,
    "Docs",
  );
}
