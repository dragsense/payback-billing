import { z } from "zod";

/**
 * Comma-separated or repeated query params → string[].
 * `?_relations=a,b` or `?_relations=a&_relations=b`
 */
export const queryStringArraySchema = z.preprocess((value) => {
  if (value == null || value === "") return undefined;
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item).split(","))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
}, z.array(z.string()).optional());

/**
 * Shared list query base (page / limit / search / sort / FE-driven joins).
 */
export const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  _relations: queryStringArraySchema,
  _select: queryStringArraySchema,
  sortBy: z.string().optional(),
  sortOrder: z
    .enum(["ASC", "DESC"])
    .or(z.enum(["asc", "desc"]))
    .transform((v) => v.toUpperCase() as "ASC" | "DESC")
    .optional(),
  sortFields: queryStringArraySchema,
  /** `true` → only soft-deleted rows (the list's "deleted" view, for restore). */
  deleted: z
    .preprocess((v) => v === true || v === "true", z.boolean())
    .optional(),
});


/**
 * `?createdAt=2026-01-01&createdAt=2026-01-31` (or comma-separated) → the
 * `[from, to]` pair the server's `between` filter reads. Pair it with
 * `field({ type: "dateRange", filter: "between" })` so the same key drives the
 * range picker in the UI.
 */
export const queryDateRangeSchema = queryStringArraySchema;

export const paginationMetaSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  lastPage: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
  hasPrevPage: z.boolean(),
});

/** Flat paginated envelope (`IPaginatedResponse`). */
export function createPaginatedSchema<TItem extends z.ZodTypeAny>(
  itemSchema: TItem,
) {
  return paginationMetaSchema.extend({
    data: z.array(itemSchema),
  });
}

/**
 * Timestamp on a read model: an ISO string over the wire, but a `Date` when a
 * server entity is returned directly from a handler (Nest serializes it).
 */
export const timestampSchema = z.union([z.string(), z.date()]);
