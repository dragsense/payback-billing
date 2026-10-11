import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** A rack or bin inside a warehouse — only used when bin locations are on. */
export const warehouseLocationSchema = z.object({
  id: z.string().uuid(),
  warehouseId: z.string().uuid(),
  code: z.string(),
  name: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** A warehouse or branch stock is held in. Every business has a default one. */
export const warehouseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  /** Where stock goes when a document names no warehouse. One per business. */
  isDefault: z.boolean(),
  isActive: z.boolean(),
  locations: z.array(warehouseLocationSchema).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createWarehouseSchema = z.object({
  code: field(z.string().trim().min(1).max(30), {
    type: "text",
    label: "Code",
    required: true,
    order: 1,
  }),
  name: field(z.string().trim().min(1).max(255), {
    type: "text",
    label: "Name",
    required: true,
    order: 2,
  }),
  address: field(
    z.preprocess(
      emptyToNull,
      z.string().max(500).nullable().optional().default(null),
    ),
    { type: "textarea", label: "Address", order: 3 },
  ),
  city: field(
    z.preprocess(
      emptyToNull,
      z.string().max(100).nullable().optional().default(null),
    ),
    { type: "text", label: "City", order: 4 },
  ),
  isDefault: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Default warehouse",
    order: 5,
  }),
  isActive: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "Active",
    order: 6,
  }),
});

export const updateWarehouseSchema = createWarehouseSchema.partial();

export const warehouseListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name or code",
    order: 1,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    order: 2,
  }),
});

export const createWarehouseLocationSchema = z.object({
  code: field(z.string().trim().min(1).max(50), {
    type: "text",
    label: "Rack / bin code",
    required: true,
    order: 1,
  }),
  name: field(
    z.preprocess(
      emptyToNull,
      z.string().max(255).nullable().optional().default(null),
    ),
    { type: "text", label: "Description", order: 2 },
  ),
  isActive: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "Active",
    order: 3,
  }),
});

export const updateWarehouseLocationSchema =
  createWarehouseLocationSchema.partial();
