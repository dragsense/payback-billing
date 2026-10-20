import type { OpenAPIObject } from "@nestjs/swagger";
import { apiReference } from "@scalar/nestjs-api-reference";
import type { Request, Response } from "express";

/**
 * The Swagger tags of the controllers marked `@AllowApiKey()` — the only part
 * of the API a key reaches, so the only part API-key users are shown.
 */
const API_KEY_TAGS = new Set(["Clients", "Companies", "Billings"]);

let handler: ((req: Request, res: Response) => void) | null = null;

/** Keep only the API-key operations of the full document. */
function apiKeySubset(document: OpenAPIObject): OpenAPIObject {
  const paths: OpenAPIObject["paths"] = {};
  for (const [path, item] of Object.entries(document.paths)) {
    const kept = Object.fromEntries(
      Object.entries(item).filter(
        ([, operation]) =>
          typeof operation === "object" &&
          operation !== null &&
          "tags" in operation &&
          (operation.tags as string[] | undefined)?.some((tag) =>
            API_KEY_TAGS.has(tag),
          ),
      ),
    );
    if (Object.keys(kept).length) paths[path] = kept;
  }
  return {
    ...document,
    paths,
    tags: document.tags?.filter((tag) => API_KEY_TAGS.has(tag.name)),
  };
}

/** Called once at startup with the full document. */
export function setApiKeyReference(
  document: OpenAPIObject,
  meta: { title: string; description: string },
): void {
  handler = apiReference({
    content: apiKeySubset(document),
    title: meta.title,
    theme: "kepler",
    layout: "modern",
    meta: { description: meta.description },
    authentication: { preferredSecurityScheme: "api-key" },
  } as Parameters<typeof apiReference>[0]) as unknown as typeof handler;
}

/** Writes the Scalar page for the API-key endpoints. */
export function sendApiKeyReference(req: Request, res: Response): void {
  if (!handler) {
    res.status(503).send("API reference is not ready");
    return;
  }
  handler(req, res);
}
