import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { ESaleTypeRule } from "./enum.js";

/** Shared row shape for lookup catalog tables. */
export const lookupValueSchema = z.object({
  id: z.string().uuid(),
  value: z.string().min(1).max(255),
  isSystem: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createLookupValueSchema = z.object({
  value: field(z.string().min(1).max(255).trim(), {
    type: "text",
    label: "Value",
    required: true,
    order: 2,
  }),
});

/** Rates accept number or numeric string; stored as string. */
export const createRateSchema = z.object({
  value: field(
    z.union([
      z.number(),
      z
        .string()
        .min(1)
        .trim()
        .refine((v) => !Number.isNaN(Number(v)), "Rate must be numeric"),
    ]),
    {
      type: "text",
      label: "Rate",
      required: true,
      order: 2,
    },
  ),
});

/** Sale types carry FBR scenario serial numbers + rule (for seeded rows). */
export const saleTypeSchema = lookupValueSchema.extend({
  registeredSerialNo: z.string().nullable(),
  unregisteredSerialNo: z.string().nullable(),
  rule: z.nativeEnum(ESaleTypeRule).nullable(),
});

const serialNoField = (label: string, order: number) =>
  field(
    z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.string().max(50).trim().nullable().optional(),
    ),
    { type: "text", label, order },
  );

const ruleField = (order: number) =>
  field(
    z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.nativeEnum(ESaleTypeRule).nullable().optional(),
    ),
    {
      type: "select",
      label: "Rule",
      order,
      options: Object.values(ESaleTypeRule).map((value) => ({
        label: value,
        value,
      })),
    },
  );

/** Create/edit a sale type — value, the two open serial-no columns, and rule. */
export const createSaleTypeSchema = z.object({
  value: field(z.string().min(1).max(255).trim(), {
    type: "text",
    label: "Value",
    required: true,
    order: 2,
  }),
  registeredSerialNo: serialNoField("Registered SN", 3),
  unregisteredSerialNo: serialNoField("Unregistered SN", 4),
  rule: ruleField(5),
});

export const lookupKindSchema = z.enum([
  "hs-codes",
  "rates",
  "item-nos",
  "sros",
  "uoms",
  "sale-types",
  "countries",
  "provinces",
]);

/**
 * A province belongs to a country, so its rows carry the link and its list can
 * be narrowed to one country — that is what makes the province picker depend on
 * the country picked above it.
 */
export const provinceSchema = lookupValueSchema.extend({
  countryId: z.string().uuid().nullable(),
  country: lookupValueSchema.nullish(),
});

export const createProvinceSchema = z.object({
  value: field(z.string().min(1).max(255).trim(), {
    type: "text",
    label: "Value",
    required: true,
    order: 2,
  }),
  countryId: field(z.string().uuid(), {
    type: "combobox",
    label: "Country",
    required: true,
    order: 3,
  }),
});

/** Flat create-lookup UI (kind selects catalog + value). */
export const createLookupFormSchema = z.object({
  kind: field(lookupKindSchema, {
    type: "select",
    label: "Type",
    required: true,
    order: 1,
    options: [
      { label: "HS codes", value: "hs-codes" },
      { label: "Rates", value: "rates" },
      { label: "Item nos", value: "item-nos" },
      { label: "SROs", value: "sros" },
      { label: "UOMs", value: "uoms" },
      { label: "Sale types", value: "sale-types" },
      { label: "Countries", value: "countries" },
      { label: "Provinces", value: "provinces" },
    ],
  }),
  value: field(z.string().min(1).max(255).trim(), {
    type: "text",
    label: "Value",
    required: true,
    order: 2,
  }),
  registeredSerialNo: serialNoField("Registered SN", 3),
  unregisteredSerialNo: serialNoField("Unregistered SN", 4),
  rule: ruleField(5),
  /** Provinces only — which country the new province belongs to. */
  countryId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Country",
    order: 6,
  }),
});

/**
 * Every catalogue row is editable, so each create schema has an update twin.
 *
 * They are `partial()` because a PATCH sends only what changed — editing a sale
 * type's rule should not force its value and both serial numbers back over the
 * wire. The field metadata carries over, so the edit forms are generated from
 * these exactly as the create forms are.
 */
export const updateLookupValueSchema = createLookupValueSchema.partial();
export const updateRateSchema = createRateSchema.partial();
export const updateSaleTypeSchema = createSaleTypeSchema.partial();
export const updateProvinceSchema = createProvinceSchema.partial();

/** `countryId` narrows the province catalogue to one country. */
export const lookupListQuerySchema = querySchema.extend({
  countryId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
  }),
});
