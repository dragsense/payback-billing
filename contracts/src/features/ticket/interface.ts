import type { z } from "zod";
import type { ticketReplySchema, ticketSchema } from "./schema";

export interface ITicket extends z.infer<typeof ticketSchema> {}
export interface ITicketReply extends z.infer<typeof ticketReplySchema> {}
