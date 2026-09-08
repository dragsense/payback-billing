import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";

/** POST /api-keys body. */
export const createApiKeySchema = z.object({
  name: field(z.string().min(1).max(80), {
    type: "text",
    label: "Name",
    required: true,
    order: 1,
  }),
  /** Days until expiry; omit for no expiry. */
  expiresInDays: field(
    z.preprocess(
      (v) => (v === "" || v === undefined || v === null ? undefined : v),
      z.number().int().min(1).max(3650).optional(),
    ),
    {
      type: "number",
      label: "Expires in days",
      order: 2,
    },
  ),
  /**
   * Optional permission allowlist (`resource:action`).
   * Empty / omitted → full permissions of the owning user.
   */
  scopes: z.array(z.string().min(1)).max(64).optional(),
});

/** POST /api-keys/admin body — platform owner mints a key for another user. */
export const createApiKeyForUserSchema = createApiKeySchema.extend({
  userId: field(z.string().uuid(), {
    type: "hidden",
    order: 0,
  }),
});

/** Public API key row (never includes the secret). */
export const apiKeySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string(),
  /** Visible prefix for recognition, e.g. `tk_a1b2c3d4`. */
  keyPrefix: z.string(),
  scopes: z.array(z.string()).nullable(),
  lastUsedAt: timestampSchema.nullable(),
  expiresAt: timestampSchema.nullable(),
  revokedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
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
export const apiKeyListQuerySchema = querySchema;

/** GET /api-keys/admin query — platform owner lists a target user's keys. */
export const apiKeyAdminListQuerySchema = querySchema.extend({
  userId: z.string().uuid(),
});

export const revokeApiKeyResponseSchema = z.object({
  message: z.string(),
});
