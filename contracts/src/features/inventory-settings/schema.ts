import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ENegativeStockPolicy } from "./enum";

/** Stored booleans arrive as `"true"` / `"false"` when read straight from rows. */
const booleanish = (fallback: boolean) =>
  z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().default(fallback),
  );

const toggle = (label: string, order: number) =>
  field(booleanish(false), { type: "switch", label, order });

/**
 * A business's inventory switches, stored under `inventory.*` in the settings
 * table against the business. Everything defaults to **off**, so a business
 * that never opens this page keeps billing exactly as it did.
 *
 * `inventoryEnabled` is the master switch: until it is on, no document moves
 * stock and sales invoices write nothing to the stock ledger. `enabledAt` is
 * stamped by the server the first time it is turned on — it is the line before
 * which invoices are independent of stock.
 */
export const inventorySettingsSchema = z.object({
  inventoryEnabled: toggle("Inventory enabled", 1),
  enabledAt: z.string().nullable().default(null),
  poRequired: toggle("Purchase order required", 2),
  separateGrn: toggle("Goods receipt separate from purchase invoice", 3),
  multiWarehouse: toggle("Multiple warehouses", 4),
  binLocations: toggle("Rack / bin locations", 5),
  batchTracking: toggle("Batch and expiry tracking", 6),
  serialTracking: toggle("Serial / IMEI tracking", 7),
  multiUnit: toggle("Multiple units with conversion", 8),
  landedCost: toggle("Landed cost", 9),
  approvalWorkflow: toggle("Approval workflow", 10),
  /** Documents above this amount need a manager's approval. `0` = all of them. */
  approvalThreshold: field(z.coerce.number().min(0).default(0), {
    type: "number",
    label: "Approval needed above",
    order: 11,
  }),
  /** Sales tax a new purchase line starts with, as a percentage. */
  defaultSalesTaxRate: field(z.coerce.number().min(0).max(100).default(18), {
    type: "number",
    label: "Standard sales tax %",
    order: 13,
  }),
  /** Further tax on a purchase from a supplier who is not sales-tax registered. */
  furtherTaxRate: field(z.coerce.number().min(0).max(100).default(4), {
    type: "number",
    label: "Further tax %",
    order: 14,
  }),
  negativeStockPolicy: field(
    z.nativeEnum(ENegativeStockPolicy).default(ENegativeStockPolicy.WARN),
    { type: "select", label: "Selling more than in stock", order: 12 },
  ),
});

/**
 * PUT /inventory-settings — any subset. `enabledAt` is the server's to set.
 * No defaults here: an omitted key must stay untouched, not be reset.
 */
export const updateInventorySettingsSchema = z
  .object({
    inventoryEnabled: z.boolean(),
    poRequired: z.boolean(),
    separateGrn: z.boolean(),
    multiWarehouse: z.boolean(),
    binLocations: z.boolean(),
    batchTracking: z.boolean(),
    serialTracking: z.boolean(),
    multiUnit: z.boolean(),
    landedCost: z.boolean(),
    approvalWorkflow: z.boolean(),
    approvalThreshold: z.coerce.number().min(0),
    defaultSalesTaxRate: z.coerce.number().min(0).max(100),
    furtherTaxRate: z.coerce.number().min(0).max(100),
    negativeStockPolicy: z.nativeEnum(ENegativeStockPolicy),
  })
  .partial()
  .strict();

/** Stored `inventory.*` settings as the complete block the app works with. */
export function resolveInventorySettings(
  stored: Record<string, unknown> | null | undefined,
): z.infer<typeof inventorySettingsSchema> {
  const parsed = inventorySettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : inventorySettingsSchema.parse({});
}
