import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import {
  conversionRateField,
  documentCurrencyField,
} from "../../lib/document-currency";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { supplierSchema } from "../supplier/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EPurchaseOrderStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const purchaseOrderItemSchema = z.object({
  id: z.string().uuid(),
  purchaseOrderId: z.string().uuid(),
  productId: z.string().uuid(),
  /** The unit ordered in; `null` is the product's base unit. */
  unit: z.string().nullable(),
  unitFactor: z.number(),
  quantity: z.number(),
  unitCost: z.number(),
  discountPercent: z.number(),
  taxRate: z.number(),
  lineSubtotal: z.number(),
  taxAmount: z.number(),
  lineTotal: z.number(),
  /** Accepted on posted goods receipts so far, in the line's own unit. */
  receivedQty: z.number(),
  product: productSchema.nullish(),
});

/** An order placed with a supplier. It moves no stock — receiving it does. */
export const purchaseOrderSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  /** The currency every amount on the document is in. */
  currency: z.string(),
  /** Its rate to the base currency on the document's date; `null` in the base currency. */
  conversionRate: z.number().nullable(),
  supplierId: z.string().uuid(),
  orderDate: timestampSchema,
  expectedDate: z.string().nullable(),
  warehouseId: z.string().uuid().nullable(),
  status: z.nativeEnum(EPurchaseOrderStatus),
  subtotal: z.number(),
  taxAmount: z.number(),
  totalAmount: z.number(),
  terms: z.string().nullable(),
  notes: z.string().nullable(),
  approvedAt: timestampSchema.nullable(),
  approvedByUserId: z.string().uuid().nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(purchaseOrderItemSchema).optional(),
  supplier: supplierSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const purchaseOrderItemInputSchema = z.object({
  productId: z.string().uuid(),
  unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0),
  discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: field(z.string().uuid(), {
    type: "combobox",
    label: "Supplier",
    required: true,
    order: 1,
  }),
  currency: documentCurrencyField(1.1),
  conversionRate: conversionRateField(1.2),
  orderDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Order date",
    order: 2,
  }),
  expectedDate: field(
    z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    { type: "date", label: "Expected date", order: 3 },
  ),
  /** Where the goods are expected. Blank is the default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Warehouse", order: 4 },
  ),
  terms: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Terms", order: 5 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 6 },
  ),
  items: field(z.array(purchaseOrderItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 7,
  }),
});

export const updatePurchaseOrderSchema = createPurchaseOrderSchema.partial();

export const cancelPurchaseOrderSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const purchaseOrderListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EPurchaseOrderStatus).optional(), {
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
  orderDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Order date",
    filter: "between",
    order: 4,
  }),
});

/**
 * An order line that has not been fully received — what a goods receipt is
 * raised against, and what "pending purchase orders" is made of.
 */
export const pendingPurchaseOrderItemSchema = purchaseOrderItemSchema.extend({
  /** `quantity − receivedQty`, in the line's own unit. */
  pendingQty: z.number(),
  purchaseOrder: z.object({
    id: z.string().uuid(),
    documentNo: z.string(),
    orderDate: timestampSchema,
    expectedDate: z.string().nullable(),
    currency: z.string(),
    conversionRate: z.number().nullable(),
  }),
});

export const pendingPurchaseOrderItemsQuerySchema = z.object({
  supplierId: z.string().uuid(),
});
