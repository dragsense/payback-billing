import type {
  TCreateTicketData,
  TCreateTicketReplyData,
  TUpdateTicketData,
} from "@payback-billing/contracts";
import {
  Archive,
  CircleCheck,
  Clock,
  Inbox,
  LifeBuoy,
  LoaderCircle,
} from "lucide-react";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { ticketRepliesService, ticketsService } from "../api";
import { TicketFormModal } from "../form/ticket-form-modal";
import { TicketList } from "../list/ticket-list";
import { ticketKeys } from "../query-keys";
import { TicketDetail } from "../view/ticket-detail";

/**
 * Every op tickets owns. Access is by level on the server (platform owner +
 * business owner), and the route is level-gated the same way.
 */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listTickets");
  refetchOp(ops, "getTicket");
  invalidateQueriesKey(ticketKeys.all);
};

const refreshReplies = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listTicketReplies");
  invalidateQueriesKey(ticketKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  status:
    typeof params.status === "string" ? (params.status as never) : undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["priority", "category", "createdAt"]),
});

export const ticketsOpsCore = {
  listTickets: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 20 },
    queryKey: ticketKeys.list,
    invalidateKey: ticketKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      ticketsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        ticketsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.tickets", icon: LifeBuoy },
        { key: "open", label: "listStats.open", icon: Inbox },
        { key: "inProgress", label: "listStats.inProgress", icon: LoaderCircle },
        { key: "pending", label: "listStats.pending", icon: Clock },
        { key: "resolved", label: "listStats.resolved", icon: CircleCheck },
        { key: "closed", label: "listStats.closed", icon: Archive },
      ],
    },
    component: TicketList,
    auto: false,
  },
  getTicket: {
    kind: "query" as const,
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      ticketKeys.detail(String(params.id ?? "")),
    invalidateKey: ticketKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return ticketsService.getOne(id);
    },
    component: TicketDetail,
    auto: false,
  },
  createTicket: {
    kind: "mutation" as const,
    mutate: (body: unknown) => ticketsService.create(body as TCreateTicketData),
    component: TicketFormModal,
    auto: true,
    onSuccess,
  },
  updateTicket: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateTicketData;
      return ticketsService.update(id, body);
    },
    component: TicketFormModal,
    auto: true,
    onSuccess,
  },
  deleteTicket: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => ticketsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreTicket: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => ticketsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
  /** The conversation on one ticket — data only, rendered by `TicketDetail`. */
  listTicketReplies: {
    kind: "query" as const,
    initialParams: { ticketId: "" },
    queryKey: (params: Record<string, unknown>) =>
      ticketKeys.replies(String(params.ticketId ?? "")),
    invalidateKey: ticketKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const ticketId = typeof params.ticketId === "string" ? params.ticketId : "";
      if (!ticketId) return Promise.resolve(null);
      return ticketRepliesService.list(ticketId);
    },
    auto: false,
  },
  createTicketReply: {
    kind: "mutation" as const,
    mutate: (body: unknown) =>
      ticketRepliesService.create(body as TCreateTicketReplyData),
    auto: false,
    onSuccess: refreshReplies,
  },
  deleteTicketReply: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      ticketRepliesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshReplies,
  },
} satisfies Record<string, OpConfig>;
