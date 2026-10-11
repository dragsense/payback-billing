import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { serialNumbersSchema } from "../product-serial/schema";
import { productSchema } from "../product/schema";
import { supplierSchema } from "../supplier/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EGoodsReceiptStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const goodsReceiptItemSchema = z.object({
  id: z.string().uuid(),
  goodsReceiptId: z.string().uuid(),
  productId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  /** The unit the line was entered in; `null` is the product's base unit. */
  unit: z.string().nullable(),
  /** Base units in one `unit`, as it stood when the line was saved. */
  unitFactor: z.number(),
  /** The order line this receives against, when there is one. */
  purchaseOrderItemId: z.string().uuid().nullable().optional(),
  /** From the purchase order, when the receipt is against one. */
  orderedQty: z.number().nullable(),
  receivedQty: z.number(),
  /** Only this enters stock. */
  acceptedQty: z.number(),
  rejectedQty: z.number(),
  rejectReason: z.string().nullable(),
  /** What one `unit` is expected to cost — what the stock is valued at. */
  unitCost: z.number(),
  /** How much of `acceptedQty` a purchase invoice has since covered. */
  invoicedQty: z.number(),
  batchNo: z.string().nullable(),
  mfgDate: z.string().nullable(),
  expiryDate: z.string().nullable(),
  /** The serial / IMEI numbers received on the line, for a serial-tracked product. */
  serials: z.array(z.string()).nullish(),
  product: productSchema.nullish(),
});

/** Goods received note — what actually arrived from a supplier. */
export const goodsReceiptSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  documentDate: timestampSchema,
  supplierId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  /** The supplier's own delivery challan number. */
  supplierChallanNo: z.string().nullable(),
  receivedBy: z.string().nullable(),
  status: z.nativeEnum(EGoodsReceiptStatus),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(goodsReceiptItemSchema).optional(),
  supplier: supplierSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const goodsReceiptItemInputSchema = z
  .object({
    productId: z.string().uuid(),
    /** Set when receiving an order line; its product, unit and rate are the line's. */
    purchaseOrderItemId: z.preprocess(
      emptyToNull,
      z.string().uuid().nullable().optional(),
    ),
    locationId: z.preprocess(
      emptyToNull,
      z.string().uuid().nullable().optional(),
    ),
    unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    receivedQty: z.coerce.number().positive(),
    /** Left out, everything received is accepted. */
    rejectedQty: z.coerce.number().min(0).optional().default(0),
    rejectReason: z.preprocess(
      emptyToNull,
      z.string().max(500).nullable().optional(),
    ),
    unitCost: z.coerce.number().min(0),
    batchNo: z.preprocess(
      emptyToNull,
      z.string().max(100).nullable().optional(),
    ),
    mfgDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    expiryDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    serials: serialNumbersSchema,
  })
  .refine((item) => item.rejectedQty <= item.receivedQty, {
    message: "Rejected quantity cannot be more than what was received",
    path: ["rejectedQty"],
  })
  .refine((item) => item.rejectedQty === 0 || Boolean(item.rejectReason), {
    message: "Say why the quantity was rejected",
    path: ["rejectReason"],
  });

/** Saved as a draft — nothing enters stock until it is posted. */
export const createGoodsReceiptSchema = z.object({
  supplierId: field(z.string().uuid(), {
    type: "combobox",
    label: "Supplier",
    required: true,
    order: 1,
  }),
  documentDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 2,
  }),
  /** Blank is the business's default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Warehouse", order: 3 },
  ),
  supplierChallanNo: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "text", label: "Supplier's challan no.", order: 4 },
  ),
  receivedBy: field(
    z.preprocess(emptyToNull, z.string().max(255).nullable().optional()),
    { type: "text", label: "Received by", order: 5 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 6 },
  ),
  items: field(z.array(goodsReceiptItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 7,
  }),
});

export const updateGoodsReceiptSchema = createGoodsReceiptSchema.partial();

/** The reversing entries carry this reason, so it is not optional. */
export const cancelGoodsReceiptSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const goodsReceiptListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number, challan or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EGoodsReceiptStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  supplierId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Supplier",
    filter: "eq",
    order: 3,
  }),
});

/**
 * A posted receipt line that a purchase invoice has not fully covered yet —
 * what "GRNs not yet invoiced" is made of, and what an invoice picks from.
 */
export const pendingGoodsReceiptItemSchema = goodsReceiptItemSchema.extend({
  /** `acceptedQty − invoicedQty`, in the line's own unit. */
  pendingQty: z.number(),
  goodsReceipt: z.object({
    id: z.string().uuid(),
    documentNo: z.string(),
    documentDate: timestampSchema,
    supplierChallanNo: z.string().nullable(),
  }),
});

export const pendingGoodsReceiptItemsQuerySchema = z.object({
  supplierId: z.string().uuid(),
});
