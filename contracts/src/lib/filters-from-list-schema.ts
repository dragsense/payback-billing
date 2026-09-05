import type { z } from "zod";
import type { TListFilterSpec } from "./field-meta.types";

/**
 * Build `EntityQueryConfig.filters` from a list-query Zod object.
 * Stub: returns empty map until full field-meta helpers are ported.
 */
export function filtersFromListSchema(
  _schema: z.ZodTypeAny,
): Record<string, TListFilterSpec> {
  return {};
}
