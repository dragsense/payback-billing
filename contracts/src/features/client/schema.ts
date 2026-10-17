import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { clientSubscriptionSchema } from "../client-subscription/schema";
import { companyFieldsSchema } from "../company/schema";
import { ownerRefSchema, updateUserSchema, userSchema } from "../index";
import { EClientType } from "./enum";

export const clientSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  /** Exactly one company per client, enforced by a unique key on the column. */
  companyId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  /** What kind of customer this is — B2B, B2C and so on. */
  clientType: z.nativeEnum(EClientType).optional(),
  /** Whether this client may use the business portal. */
  portalAccess: z.boolean().optional(),
  /** Whether the client may cancel their own subscription from the portal. */
  canCancelSubscription: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
  subscription: clientSubscriptionSchema.nullish(),
});


/**
 * What the client may do in the business portal. `canCancelSubscription` only
 * means anything while `portalAccess` is on — a client who cannot sign in
 * cannot cancel anything — so the server stores it off otherwise.
 */
const clientPortalFields = {
  portalAccess: z.boolean().optional(),
  canCancelSubscription: z.boolean().optional(),
};

/**
 * POST /clients — an existing or new portal user, plus the client's one company.
 * A user may own several companies across the businesses they are a client of,
 * but each client row has exactly one.
 */
export const createClientSchema = z.object({
  user: ownerRefSchema,
  clientType: field(z.nativeEnum(EClientType).optional().default(EClientType.B2B), {
    type: "select",
    label: "Client type",
    options: Object.values(EClientType).map((value) => ({
      label: value,
      value,
    })),
  }),
  /** The client's company — exactly one, and the buyer on its invoices. */
  company: companyFieldsSchema.optional(),
  ...clientPortalFields,
});

/** PATCH /clients/:id — the portal user, its company and/or its portal rights. */
export const updateClientSchema = z.object({
  user: updateUserSchema.optional(),
  clientType: z.nativeEnum(EClientType).optional(),
  company: companyFieldsSchema.optional(),
  ...clientPortalFields,
});


/**
 * Client list filters — `search` spans the portal user's name and email, plus
 * the company name; `isActive` is that user's login state.
 */
export const clientListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, email or company",
    order: 1,
  }),
  clientType: field(z.nativeEnum(EClientType).optional(), {
    type: "select",
    label: "Client type",
    filter: "eq",
    order: 2,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    filterColumn: "user.isActive",
    order: 2,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 3,
  }),
});
