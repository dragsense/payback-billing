import type { z } from "zod";
import type {
  globalSearchResponseSchema,
  globalSearchResultItemSchema,
} from "./schema.js";

export interface IGlobalSearchResultItem
  extends z.infer<typeof globalSearchResultItemSchema> {}

export interface IGlobalSearchResponse
  extends z.infer<typeof globalSearchResponseSchema> {}
