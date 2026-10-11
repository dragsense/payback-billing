import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EProductSerialStatus } from "./enum";

/**
 * One unit of a serial-tracked product — a phone by its IMEI, a machine by
 * its serial number — with where it came in and, once sold, where it went.
 */
export const productSerialSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  serialNo: z.string(),
  status: z.nativeEnum(EProductSerialStatus),
  warehouseId: z.string().uuid().nullable(),
  locationId: z.string().uuid().nullable(),
  /** What the unit cost when it came in, in the base currency. */
  unitCost: z.number().nullable(),
  /** The document it was received on: its kind, id and number. */
  sourceType: z.string().nullable(),
  sourceId: z.string().uuid().nullable(),
  sourceNo: z.string().nullable(),
  receivedAt: timestampSchema.nullable(),
  /** The sales invoice it left on. */
  billingId: z.string().uuid().nullable(),
  billingNo: z.string().nullable(),
  soldAt: timestampSchema.nullable(),
  notes: z.string().nullable(),
  product: productSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * The serial numbers typed on a document line. On a line that receives a
 * serial-tracked product there must be exactly one per unit received.
 */
export const serialNumbersSchema = z
  .array(z.string().trim().min(1).max(100))
  .max(2000)
  .optional();

/** The units picked on a sales line, by their ids. */
export const serialIdsSchema = z.array(z.string().uuid()).max(2000).optional();

export const productSerialListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Serial / IMEI",
    order: 1,
  }),
  status: field(z.nativeEnum(EProductSerialStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  productId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Product",
    filter: "eq",
    order: 3,
  }),
  warehouseId: field(z.string().uuid().optional(), {
    type: "select",
    label: "Warehouse",
    filter: "eq",
    order: 4,
  }),
});

/**
 * Marking a unit damaged, or back in stock after it was. Selling and
 * receiving change status through their documents, never here.
 */
export const updateProductSerialSchema = z.object({
  status: z.enum([EProductSerialStatus.DAMAGED, EProductSerialStatus.IN_STOCK]),
  notes: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.string().max(500).nullable().optional(),
  ),
});
