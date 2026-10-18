import { existsSync, mkdirSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import type { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { AppConfig } from "../../config";
import type { StorageConfig } from "../../config/storage.config";
import type { AppLoggerService } from "../logging";
import { PUBLIC_UPLOAD_FOLDERS } from "../file-upload/storage/interfaces/storage-provider.interface";

/** Optional SPA under `/app` when Nest serves the built client. */
export function setupStaticAssets(
  app: NestExpressApplication,
  configService: ConfigService,
  logger: AppLoggerService,
): void {
  setupPublicUploads(app, configService, logger);

  const staticDir = configService.get<AppConfig>("app")?.clientStaticDir;
  if (!staticDir || !existsSync(staticDir)) return;

  app.useStaticAssets(staticDir, { prefix: "/app", index: false });
  const express = app.getHttpAdapter().getInstance();
  express.get(/^\/app(?:\/|$)/, (_req, res) => {
    res.sendFile(join(staticDir, "index.html"));
  });
  logger.log(`SPA ${staticDir} at /app`, "AppSetup");
}

/**
 * Single public root for every local upload: files live at
 * `{publicRoot}/uploads/{folder}/...` and are served from `/uploads/...`.
 */
function setupPublicUploads(
  app: NestExpressApplication,
  configService: ConfigService,
  logger: AppLoggerService,
): void {
  const localRoot = configService.get<StorageConfig>("storage")?.localRoot;
  if (!localRoot) return;

  const publicRoot = isAbsolute(localRoot)
    ? localRoot
    : resolve(process.cwd(), localRoot);
  mkdirSync(join(publicRoot, "uploads"), { recursive: true });

  // Only the public folders; private files go through `/files/:id/content`.
  for (const folder of PUBLIC_UPLOAD_FOLDERS) {
    app.useStaticAssets(join(publicRoot, "uploads", folder), {
      prefix: `/uploads/${folder}`,
      index: false,
      dotfiles: "deny",
      setHeaders: (res) => {
        // Opened directly, a file runs nothing (an old SVG logo included);
        // shown in an <img> it is unaffected.
        res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
        res.setHeader("X-Content-Type-Options", "nosniff");
        // Names are random and never reused.
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      },
    });
  }
  logger.log(
    `Public files ${publicRoot}/uploads/{${PUBLIC_UPLOAD_FOLDERS.join(",")}}`,
    "AppSetup",
  );
}
