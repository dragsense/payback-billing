import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { documentCurrencyField } from "../../lib/document-currency";
import { field } from "../../lib/field-meta";
import { EIntegrationType } from "../integration/enum";
import { productSchema } from "../product/schema";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import {
  ESupplierFilerStatus,
  ESupplierStatus,
  ESupplierType,
} from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

const optionalText = (max: number) =>
  z.preprocess(emptyToNull, z.string().max(max).nullable().optional().default(null));

/** Who the business buys from. Independent of products — see `supplierProductSchema`. */
export const supplierSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  type: z.nativeEnum(ESupplierType),
  contactPerson: z.string().nullable(),
  phone: z.string().nullable(),
  phoneAlt: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  province: z.string().nullable(),
  ntn: z.string().nullable(),
  cnic: z.string().nullable(),
  strn: z.string().nullable(),
  registeredWith: z.array(z.nativeEnum(EIntegrationType)),
  filerStatus: z.nativeEnum(ESupplierFilerStatus),
  lastAtlCheckDate: z.string().nullable(),
  paymentTermsDays: z.number().int(),
  creditLimit: z.number().nullable(),
  currency: z.nativeEnum(ESubscriptionBillingCurrency),
  bankName: z.string().nullable(),
  accountTitle: z.string().nullable(),
  iban: z.string().nullable(),
  openingBalance: z.number(),
  /** The currency the opening balance is in. */
  openingBalanceCurrency: z.string(),
  status: z.nativeEnum(ESupplierStatus),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createSupplierSchema = z.object({
  /** Blank takes the next number in the supplier series. */
  code: field(optionalText(30), {
    type: "text",
    label: "Code",
    placeholder: "Leave blank to number automatically",
    order: 1,
  }),
  name: field(z.string().trim().min(1).max(255), {
    type: "text",
    label: "Name",
    required: true,
    order: 2,
  }),
  type: field(
    z.nativeEnum(ESupplierType).optional().default(ESupplierType.LOCAL_VENDOR),
    { type: "select", label: "Type", order: 3 },
  ),
  status: field(
    z.nativeEnum(ESupplierStatus).optional().default(ESupplierStatus.ACTIVE),
    { type: "select", label: "Status", order: 4 },
  ),
  contactPerson: field(optionalText(255), {
    type: "text",
    label: "Contact person",
    order: 5,
  }),
  phone: field(optionalText(30), { type: "text", label: "Phone", order: 6 }),
  phoneAlt: field(optionalText(30), {
    type: "text",
    label: "Other phone",
    order: 7,
  }),
  email: field(
    z.preprocess(
      emptyToNull,
      z.string().email().max(255).nullable().optional().default(null),
    ),
    { type: "email", label: "Email", order: 8 },
  ),
  address: field(optionalText(500), {
    type: "textarea",
    label: "Address",
    order: 9,
  }),
  city: field(optionalText(100), { type: "text", label: "City", order: 10 }),
  province: field(optionalText(100), {
    type: "text",
    label: "Province",
    order: 11,
  }),
  ntn: field(optionalText(20), { type: "text", label: "NTN", order: 12 }),
  cnic: field(optionalText(20), { type: "text", label: "CNIC", order: 13 }),
  strn: field(optionalText(20), { type: "text", label: "STRN", order: 14 }),
  registeredWith: field(
    z.array(z.nativeEnum(EIntegrationType)).optional().default([]),
    {
      type: "multiSelect",
      label: "Registered with",
      order: 15,
      options: Object.values(EIntegrationType).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  filerStatus: field(
    z
      .nativeEnum(ESupplierFilerStatus)
      .optional()
      .default(ESupplierFilerStatus.UNKNOWN),
    { type: "select", label: "Filer (ATL) status", order: 16 },
  ),
  lastAtlCheckDate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.date().nullable().optional().default(null),
    ),
    { type: "date", label: "Last ATL check", order: 17 },
  ),
  paymentTermsDays: field(
    z.coerce.number().int().min(0).max(3650).optional().default(0),
    { type: "number", label: "Payment terms (days)", order: 18 },
  ),
  creditLimit: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Credit limit", order: 19 },
  ),
  currency: field(
    z
      .nativeEnum(ESubscriptionBillingCurrency)
      .optional()
      .default(ESubscriptionBillingCurrency.PKR),
    { type: "select", label: "Currency", order: 20 },
  ),
  bankName: field(optionalText(255), {
    type: "text",
    label: "Bank name",
    order: 21,
  }),
  accountTitle: field(optionalText(255), {
    type: "text",
    label: "Account title",
    order: 22,
  }),
  iban: field(optionalText(34), { type: "text", label: "IBAN", order: 23 }),
  /** What the business already owed this supplier on day one. */
  openingBalance: field(z.coerce.number().optional().default(0), {
    type: "number",
    label: "Opening balance",
    order: 24,
  }),
  openingBalanceCurrency: documentCurrencyField(25),
});

export const updateSupplierSchema = createSupplierSchema.partial();

export const supplierListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, code, NTN or phone",
    order: 1,
  }),
  type: field(z.nativeEnum(ESupplierType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 2,
  }),
  status: field(z.nativeEnum(ESupplierStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 3,
  }),
});

/**
 * An optional note that a supplier sells a product: their own code and name
 * for it, and what it last cost. Never required — a product can be bought from
 * a supplier with no link at all.
 */
export const supplierProductSchema = z.object({
  id: z.string().uuid(),
  supplierId: z.string().uuid(),
  productId: z.string().uuid(),
  supplierItemCode: z.string().nullable(),
  supplierItemName: z.string().nullable(),
  lastPurchaseRate: z.number().nullable(),
  lastPurchaseDate: timestampSchema.nullable(),
  leadTimeDays: z.number().int().nullable(),
  isDefault: z.boolean(),
  product: productSchema.nullish(),
  supplier: supplierSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createSupplierProductSchema = z.object({
  productId: field(z.string().uuid(), {
    type: "combobox",
    label: "Product",
    required: true,
    order: 1,
  }),
  supplierItemCode: field(optionalText(100), {
    type: "text",
    label: "Supplier's item code",
    order: 2,
  }),
  supplierItemName: field(optionalText(255), {
    type: "text",
    label: "Supplier's item name",
    order: 3,
  }),
  leadTimeDays: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(0).max(3650).nullable().optional().default(null),
    ),
    { type: "number", label: "Lead time (days)", order: 4 },
  ),
  /** The supplier reorder suggestions group this product under. */
  isDefault: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Default supplier for this product",
    order: 5,
  }),
});

export const updateSupplierProductSchema = createSupplierProductSchema
  .omit({ productId: true })
  .partial();

export const supplierProductListQuerySchema = querySchema.extend({
  productId: z.string().uuid().optional(),
});
