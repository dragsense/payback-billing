import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { userSchema } from "../user/schema.js";
import { ETicketCategory, ETicketPriority, ETicketStatus } from "./enum.js";

/** A support ticket a business raises with the platform (Payback `tickets`). */
export const ticketSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.nativeEnum(ETicketStatus),
  priority: z.nativeEnum(ETicketPriority),
  category: z.nativeEnum(ETicketCategory),
  assignedToUserId: z.string().uuid().nullable(),
  resolvedAt: timestampSchema.nullable(),
  closedAt: timestampSchema.nullable(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  deletedAt: timestampSchema.nullable().optional(),
  createdBy: userSchema.nullable().optional(),
  assignedTo: userSchema.nullable().optional(),
});

export const createTicketSchema = z.object({
  title: field(z.string().trim().min(1).max(255), {
    type: "text",
    label: "Title",
    required: true,
    order: 1,
  }),
  /** Rich-text HTML (Tiptap); sanitized server-side before it's stored. */
  description: field(z.string().max(100000).nullable().optional(), {
    type: "textarea",
    label: "Description",
    order: 2,
  }),
  category: field(
    z.nativeEnum(ETicketCategory).optional().default(ETicketCategory.GENERAL),
    { type: "select", label: "Category", order: 3 },
  ),
  priority: field(
    z.nativeEnum(ETicketPriority).optional().default(ETicketPriority.MEDIUM),
    { type: "select", label: "Priority", order: 4 },
  ),
});

/** Status / assignment are platform-side; the creator can edit the text. */
export const updateTicketSchema = createTicketSchema.partial().extend({
  status: z.nativeEnum(ETicketStatus).optional(),
  assignedToUserId: z.string().uuid().nullable().optional(),
});

/** Ticket list filters — state, urgency, subject area and when it was opened. */
export const ticketListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Title, description or reporter",
    order: 1,
  }),
  status: field(z.nativeEnum(ETicketStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  priority: field(z.nativeEnum(ETicketPriority).optional(), {
    type: "select",
    label: "Priority",
    filter: "eq",
    order: 3,
  }),
  category: field(z.nativeEnum(ETicketCategory).optional(), {
    type: "select",
    label: "Category",
    filter: "eq",
    order: 4,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Opened",
    filter: "between",
    order: 5,
  }),
});

/** One message on a ticket; `isInternal` notes are platform-only. */
export const ticketReplySchema = z.object({
  id: z.string().uuid(),
  ticketId: z.string().uuid(),
  message: z.string(),
  isInternal: z.boolean(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  createdBy: userSchema.nullable().optional(),
});

export const createTicketReplySchema = z.object({
  ticketId: z.string().uuid(),
  message: z.string().trim().min(1).max(10000),
  isInternal: z.boolean().optional().default(false),
});

export const ticketReplyListQuerySchema = querySchema.extend({
  ticketId: z.string().uuid(),
});
