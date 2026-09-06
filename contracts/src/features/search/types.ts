import type { z } from "zod";
import type {
  globalSearchQuerySchema,
  globalSearchResponseSchema,
  globalSearchResultItemSchema,
} from "./schema.js";

export interface IGlobalSearchResultItem
  extends z.infer<typeof globalSearchResultItemSchema> {}

export interface IGlobalSearchResponse
  extends z.infer<typeof globalSearchResponseSchema> {}

export type TGlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>;
