import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type {
  createTicketReplySchema,
  createTicketSchema,
  ticketListQuerySchema,
  ticketReplyListQuerySchema,
  updateTicketSchema,
} from "./schema.js";

export type TCreateTicketData = z.infer<typeof createTicketSchema>;
export type TUpdateTicketData = z.infer<typeof updateTicketSchema>;
export type TTicketListQuery = z.infer<typeof ticketListQuerySchema>;
export type TCreateTicketReplyData = z.infer<typeof createTicketReplySchema>;
export type TTicketReplyListQuery = z.infer<typeof ticketReplyListQuerySchema>;
export type TCreateTicketResponse = IMessageResponse & { id: string };
