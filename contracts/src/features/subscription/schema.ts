import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { EIntegrationType } from "../integration/enum.js";
import {
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "./enum.js";

const featureSchema = z.nativeEnum(ESubscriptionFeatures);
const frequencySchema = z.nativeEnum(ESubscriptionFrequency);
const integrationTypeSchema = z.nativeEnum(EIntegrationType);

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const subscriptionSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  status: z.nativeEnum(ESubscriptionStatus),
  sortOrder: z.number().int().nullable(),
  color: z.string().max(7).nullable(),
  price: z.coerce.number(),
  discountPercentage: z.number().int().nullable(),
  integrationFee: z.coerce.number().nullable(),
  yearlyDiscount: z.number().int().nullable(),
  frequency: z.array(frequencySchema).min(1),
  features: z.array(featureSchema),
  /** Integration types (FBR/PRA) this plan grants — a business may only add
   * the integrations its active subscription's plan lists here. */
  integrationTypes: z.array(integrationTypeSchema),
  autoRenewal: z.boolean(),
  /** Whether the plan entitles the business to a domain of its own. */
  supportsCustomDomain: z.boolean().optional(),
  trialPeriod: z.number().int().nullable(),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  /** Invoice tax fields copied onto every billing this plan generates. */
  saleType: z.string().nullable().optional(),
  uoM: z.string().nullable().optional(),
  hsCode: z.string().nullable().optional(),
  taxRate: z.coerce.number().nullable().optional(),
  sroNo: z.string().nullable().optional(),
  itemNo: z.string().nullable().optional(),
  /** Percentages (0–100), not flat amounts — as on a billing. */
  extraTax: z.number().nullable().optional(),
  furtherTax: z.number().nullable().optional(),
  stWithheldAtSource: z.number().nullable().optional(),
  /** When above zero it replaces sales tax. */
  fedPayable: z.number().nullable().optional(),
  /** Free-form plan settings — `integrationTypes` is where its invoices are filed. */
  settings: z.record(z.string(), z.unknown()).nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** Create body — defaults live here; service passes through. */
export const createSubscriptionSchema = z.object({
  title: field(z.string().min(1).max(255), {
    type: "text",
    label: "Title",
    required: true,
    order: 1,
  }),
  description: field(
    z.preprocess(
      emptyToNull,
      z.string().max(5000).nullable().optional().default(null),
    ),
    {
      type: "textarea",
      label: "Description",
      order: 2,
    },
  ),
  status: field(
    z
      .nativeEnum(ESubscriptionStatus)
      .optional()
      .default(ESubscriptionStatus.ACTIVE),
    {
      type: "select",
      label: "Status",
      required: true,
      order: 3,
      options: Object.values(ESubscriptionStatus).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  sortOrder: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(0).nullable().optional().default(null),
    ),
    {
      type: "number",
      label: "Sort order",
      order: 4,
    },
  ),
  color: field(
    z.preprocess(
      emptyToNull,
      z
        .string()
        .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
        .nullable()
        .optional()
        .default(null),
    ),
    {
      type: "text",
      label: "Color",
      order: 5,
    },
  ),
  price: field(z.coerce.number().min(0), {
    type: "number",
    label: "Price",
    required: true,
    order: 6,
  }),
  discountPercentage: field(
    z.preprocess(
      emptyToNull,
      z.coerce
        .number()
        .int()
        .min(0)
        .max(100)
        .nullable()
        .optional()
        .default(null),
    ),
    {
      type: "number",
      label: "Discount %",
      order: 7,
    },
  ),
  integrationFee: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    {
      type: "number",
      label: "Integration fee",
      order: 8,
    },
  ),
  yearlyDiscount: field(
    z.preprocess(
      emptyToNull,
      z.coerce
        .number()
        .int()
        .min(0)
        .max(100)
        .nullable()
        .optional()
        .default(null),
    ),
    {
      type: "number",
      label: "Yearly discount %",
      order: 9,
    },
  ),
  frequency: field(
    z
      .array(frequencySchema)
      .min(1)
      .default([ESubscriptionFrequency.MONTHLY]),
    {
      type: "hidden",
      label: "Frequency",
      required: true,
      order: 10,
    },
  ),
  features: field(z.array(featureSchema).optional().default([]), {
    type: "hidden",
    label: "Features",
    order: 11,
  }),
  integrationTypes: field(
    z.array(integrationTypeSchema).optional().default([]),
    {
      type: "hidden",
      label: "Integration types",
      order: 11.5,
    },
  ),
  autoRenewal: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Auto renewal",
    order: 12,
  }),
  /**
   * Without this the business is limited to a label under the platform domain;
   * with it, it may point a domain it owns at the app.
   */
  supportsCustomDomain: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Custom domain",
    order: 12.5,
  }),
  trialPeriod: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(0).nullable().optional().default(null),
    ),
    {
      type: "number",
      label: "Trial days",
      order: 13,
    },
  ),
  billingCurrency: field(
    z
      .nativeEnum(ESubscriptionBillingCurrency)
      .optional()
      .default(ESubscriptionBillingCurrency.USD),
    {
      type: "select",
      label: "Billing currency",
      order: 14,
      options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  /* Invoice tax fields — copied onto every billing this plan generates. */
  saleType: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "select", label: "Sale type", order: 15 },
  ),
  uoM: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "select", label: "Unit of measurement", order: 16 },
  ),
  hsCode: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    { type: "select", label: "HS code", order: 17 },
  ),
  taxRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Tax rate (%)", order: 18 },
  ),
  sroNo: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "select", label: "SRO no.", order: 19 },
  ),
  itemNo: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    { type: "select", label: "Item no.", order: 20 },
  ),
  extraTax: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Extra tax (%)", order: 21 },
  ),
  furtherTax: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Further tax (%)", order: 22 },
  ),
  stWithheldAtSource: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "ST withheld at source (%)", order: 23 },
  ),
  fedPayable: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "FED payable (%)", order: 24 },
  ),
  /**
   * Free-form plan settings. `integrationTypes` holds the tax authorities the
   * plan's invoices are filed with — the form's "File with" choice.
   */
  settings: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const updateSubscriptionSchema = createSubscriptionSchema.partial();

/** Platform plan list filters — status, billing shape and price band. */
export const subscriptionListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Plan title or description",
    order: 1,
  }),
  status: field(z.nativeEnum(ESubscriptionStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  billingCurrency: field(z.nativeEnum(ESubscriptionBillingCurrency).optional(), {
    type: "select",
    label: "Currency",
    filter: "eq",
    order: 3,
  }),
  priceMin: field(z.coerce.number().optional(), {
    type: "number",
    label: "Min price",
    filter: "gte",
    filterColumn: "price",
    order: 4,
  }),
  priceMax: field(z.coerce.number().optional(), {
    type: "number",
    label: "Max price",
    filter: "lte",
    filterColumn: "price",
    order: 5,
  }),
});
