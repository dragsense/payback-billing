import type {
  IMessageResponse,
  IPaginatedResponse,
  ITicket,
  ITicketReply,
  TCreateTicketData,
  TCreateTicketReplyData,
  TCreateTicketResponse,
  TTicketListQuery,
  TUpdateTicketData,
} from "@payback-billing/contracts";
import { apiRequest, BaseService } from "~/lib/api";

class TicketsService extends BaseService<
  ITicket,
  TCreateTicketData,
  TUpdateTicketData
> {
  constructor() {
    super("/tickets");
  }

  list(query: Partial<TTicketListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ITicket>({ page, limit, ...rest }) as Promise<
      IPaginatedResponse<ITicket>
    >;
  }

  getOne(id: string) {
    return this.getSingle<ITicket>(undefined, `/${id}`);
  }

  create(body: TCreateTicketData) {
    return this.post<TCreateTicketResponse>(body);
  }

  update(id: string, body: TUpdateTicketData) {
    return this.patch<IMessageResponse>(body, undefined, `/${id}`);
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  /** Image for the description editor — returns its public url. */
  uploadImage(file: File) {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<TCreateTicketResponse & { url: string }>("/tickets/images", {
      method: "POST",
      data: form,
    });
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

/** Replies are their own resource (`/ticket-replies`), like Payback. */
class TicketRepliesService extends BaseService<
  ITicketReply,
  TCreateTicketReplyData
> {
  constructor() {
    super("/ticket-replies");
  }

  list(ticketId: string, page = 1, limit = 100) {
    return this.get<ITicketReply>({ ticketId, page, limit }) as Promise<
      IPaginatedResponse<ITicketReply>
    >;
  }

  create(body: TCreateTicketReplyData) {
    return this.post<TCreateTicketResponse>(body);
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const ticketsService = new TicketsService();
export const ticketRepliesService = new TicketRepliesService();
