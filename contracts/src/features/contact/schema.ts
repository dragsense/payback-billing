import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { EContactStatus } from "./enum";

/** `POST /contact` — public website lead form (Payback `CreateContactDto`). */
export const createContactSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(50).optional().default(""),
  businessName: z.string().trim().max(255).optional().default(""),
  plan: z.string().trim().max(100).optional().default(""),
  message: z.string().trim().max(5000).optional().default(""),
});

/** A stored website lead — the platform owner works these. */
export const contactSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  businessName: z.string(),
  plan: z.string(),
  message: z.string(),
  status: z.nativeEnum(EContactStatus),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  deletedAt: timestampSchema.nullable().optional(),
});

/** `PATCH /contact/:id` — the platform owner moves a lead along. */
export const updateContactSchema = z.object({
  status: z.nativeEnum(EContactStatus),
});

/** Lead list filters. */
export const contactListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, email, phone or business",
    order: 1,
  }),
  status: field(z.nativeEnum(EContactStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Received",
    filter: "between",
    order: 3,
  }),
});
