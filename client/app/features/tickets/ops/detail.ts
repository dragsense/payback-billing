import { createOps, pickOps } from "~/ops";
import { ticketsOpsCore } from "./core";

export const ticketDetailOps = createOps({
  id: "ticket-detail",
  scope: "page",
  ops: pickOps(ticketsOpsCore, [
    "getTicket",
    "updateTicket",
    "deleteTicket",
    "listTicketReplies",
    "createTicketReply",
    "deleteTicketReply",
  ]),
});
