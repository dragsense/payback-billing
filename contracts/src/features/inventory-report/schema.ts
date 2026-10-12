import { z } from "zod";
import { timestampSchema } from "../../common/schema";
import {
  EInventoryReport,
  EInventoryReportColumnType,
  EReportExportStatus,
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
  /** One client — the report then holds only their records. */
  clientId: optionalUuid,
  /** One staff member — the report then holds only their records. */
  staffId: optionalUuid,
  /** Only rows in this currency. */
  currency: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.string().length(3).optional(),
  ),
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
  "clientId",
  "staffId",
  "currency",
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
  /** Add this column up in the totals — per currency where rows have one. */
  total: z.boolean().optional(),
});

/**
 * A report as a table: its columns, its rows, and its totals. Where rows are
 * in different currencies there is one totals row per currency — each carries
 * its currency in the same column the rows do — and never a sum across them.
 */
export const inventoryReportSchema = z.object({
  report: z.nativeEnum(EInventoryReport),
  title: z.string(),
  /** `YYYY-MM-DD` — the day the figures were read. */
  generatedOn: z.string(),
  /** The currency stock values and profit are in. */
  baseCurrency: z.string(),
  columns: z.array(inventoryReportColumnSchema),
  rows: z.array(z.record(z.unknown())),
  /** How many rows the report has in all. */
  rowCount: z.number(),
  /**
   * The screen shows only the first part of a very long report — `rows` is
   * cut short and there are no totals. The export has everything.
   */
  truncated: z.boolean(),
  totals: z.array(z.record(z.unknown())).nullable(),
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

/** A report file prepared in the background, as its owner sees it. */
export const reportExportSchema = z.object({
  id: z.string().uuid(),
  group: z.nativeEnum(EReportGroup),
  report: z.nativeEnum(EInventoryReport),
  title: z.string(),
  status: z.nativeEnum(EReportExportStatus),
  fileName: z.string(),
  fileSize: z.number(),
  rowCount: z.number(),
  message: z.string().nullable(),
  /** Under the API root; `null` until the file is ready. */
  downloadPath: z.string().nullable(),
  createdAt: timestampSchema,
  completedAt: timestampSchema.nullable(),
});

/** Who a reports page can be narrowed to — its pickers' options. */
export const reportPartyOptionsSchema = z.object({
  clients: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
  staff: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
});

/** Raising draft purchase orders from the reorder report's suggestions. */
export const createReorderPurchaseOrdersSchema = z.object({
  /** Which suggested products to order. Blank is every suggestion. */
  productIds: z.array(z.string().uuid()).max(500).optional(),
  warehouseId: optionalUuid,
});
