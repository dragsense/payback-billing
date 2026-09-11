import { createOps, pickOps } from "~/ops";
import { ticketsOpsCore } from "./core";

export const ticketsListOps = createOps({
  id: "tickets-list",
  scope: "page",
  ops: pickOps(ticketsOpsCore, [
    "listTickets",
    "createTicket",
    "deleteTicket",
    "restoreTicket",
  ]),
});
