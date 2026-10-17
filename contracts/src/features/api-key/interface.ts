import type { z } from "zod";
import {
  apiKeyAvailabilitySchema,
  apiKeyListResponseSchema,
  apiKeySchema,
  createApiKeyResponseSchema,
} from "./schema";

export interface IApiKey extends z.infer<typeof apiKeySchema> {}
export interface ICreateApiKeyResponse
  extends z.infer<typeof createApiKeyResponseSchema> {}
export interface IApiKeyAvailability
  extends z.infer<typeof apiKeyAvailabilitySchema> {}
export interface IApiKeyListResponse
  extends z.infer<typeof apiKeyListResponseSchema> {}
