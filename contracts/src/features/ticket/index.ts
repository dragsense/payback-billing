export { ETicketCategory, ETicketPriority, ETicketStatus } from "./enum";
export {
  ticketSchema,
  createTicketSchema,
  updateTicketSchema,
  ticketListQuerySchema,
  ticketReplySchema,
  createTicketReplySchema,
  ticketReplyListQuerySchema,
} from "./schema";
export type { ITicket, ITicketReply } from "./interface";
export type {
  TCreateTicketData,
  TUpdateTicketData,
  TTicketListQuery,
  TCreateTicketReplyData,
  TTicketReplyListQuery,
  TCreateTicketResponse,
} from "./types";
