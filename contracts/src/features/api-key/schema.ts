import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

/** POST /api-keys body. */
export const createApiKeySchema = z.object({
  name: z.string().min(1).max(80),
  /** Days until expiry; omit for no expiry. */
  expiresInDays: z.number().int().min(1).max(3650).optional(),
  /**
   * Optional permission allowlist (`resource:action`).
   * Empty / omitted → full permissions of the owning user.
   */
  scopes: z.array(z.string().min(1)).max(64).optional(),
});

/** POST /api-keys/admin body — platform owner mints a key for another user. */
export const createApiKeyForUserSchema = createApiKeySchema.extend({
  userId: z.string().uuid(),
});

/** Public API key row (never includes the secret). */
export const apiKeySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string(),
  /** Visible prefix for recognition, e.g. `tk_a1b2c3d4`. */
  keyPrefix: z.string(),
  scopes: z.array(z.string()).nullable(),
  lastUsedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime().nullable(),
  revokedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});

/** Create response — plaintext `key` returned once. */
export const createApiKeyResponseSchema = z.object({
  apiKey: apiKeySchema,
  /** Full secret — store it now; it cannot be retrieved again. */
  key: z.string().min(1),
  message: z.string(),
});

export const apiKeyListResponseSchema = z.object({
  items: z.array(apiKeySchema),
});

/** GET /api-keys query */
export const apiKeyListQuerySchema = listQuerySchema;

/** GET /api-keys/admin query — platform owner lists a target user's keys. */
export const apiKeyAdminListQuerySchema = listQuerySchema.extend({
  userId: z.string().uuid(),
});

export const revokeApiKeyResponseSchema = z.object({
  message: z.string(),
});
