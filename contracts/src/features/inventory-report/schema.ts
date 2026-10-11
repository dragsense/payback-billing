import { z } from "zod";
import {
  EInventoryReport,
  EInventoryReportColumnType,
  EReportGroup,
} from "./enum";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .optional();

const optionalUuid = z.preprocess(
  (v) => (v === "" || v === null ? undefined : v),
  z.string().uuid().optional(),
);

/**
 * What a report can be narrowed by. Each report uses the filters that mean
 * something to it and ignores the rest — see `usesFilters` on the report.
 */
export const inventoryReportQuerySchema = z.object({
  from: dateOnly,
  to: dateOnly,
  warehouseId: optionalUuid,
  supplierId: optionalUuid,
  productId: optionalUuid,
  /**
   * A number of days: how far ahead "near expiry" looks, or how long without
   * a sale makes stock dead. Blank takes the report's own default.
   */
  days: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.coerce.number().int().min(1).max(3650).optional(),
  ),
});

export const inventoryReportFilterSchema = z.enum([
  "dateRange",
  "warehouseId",
  "supplierId",
  "productId",
  "days",
]);

export const inventoryReportColumnSchema = z.object({
  /** The row key the column reads, and the key its heading is translated by. */
  key: z.string(),
  /** The heading in English — what an export prints. */
  label: z.string(),
  type: z.nativeEnum(EInventoryReportColumnType),
  /**
   * For a money column: the row key holding that row's currency. Without one
   * the column is in the base currency stock is valued in.
   */
  currencyKey: z.string().optional(),
  /** Add this column up in the totals row. Never set for mixed currencies. */
  total: z.boolean().optional(),
});

/** A report as a table: its columns, its rows, and a totals row if it has one. */
export const inventoryReportSchema = z.object({
  report: z.nativeEnum(EInventoryReport),
  title: z.string(),
  /** `YYYY-MM-DD` — the day the figures were read. */
  generatedOn: z.string(),
  /** The currency stock values and profit are in. */
  baseCurrency: z.string(),
  columns: z.array(inventoryReportColumnSchema),
  rows: z.array(z.record(z.unknown())),
  totals: z.record(z.number()).nullable(),
});

/** One report as the report list offers it. */
export const inventoryReportInfoSchema = z.object({
  report: z.nativeEnum(EInventoryReport),
  group: z.nativeEnum(EReportGroup),
  title: z.string(),
  usesFilters: z.array(inventoryReportFilterSchema),
  /** Shows what stock cost — only with `products:view_cost`. */
  needsCost: z.boolean(),
});

/** Raising draft purchase orders from the reorder report's suggestions. */
export const createReorderPurchaseOrdersSchema = z.object({
  /** Which suggested products to order. Blank is every suggestion. */
  productIds: z.array(z.string().uuid()).max(500).optional(),
  warehouseId: optionalUuid,
});
