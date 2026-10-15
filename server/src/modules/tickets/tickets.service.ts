import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  ETicketStatus,
  EUserLevels,
  filtersFromListSchema,
  ticketListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type ITicket,
  type ITicketReply,
  type TCreateTicketData,
  type TCreateTicketReplyData,
  type TCreateTicketResponse,
  type TTicketListQuery,
  type TTicketReplyListQuery,
  type TUpdateTicketData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { DomainEventRegistry, EventService } from "../../common/events";
import { FileUploadService } from "../../common/file-upload";
import { TicketEntity, TicketReplyEntity } from "./entities";
import { sanitizeTicketHtml } from "./sanitize-ticket-html";

/** Storage folder for images pasted into ticket descriptions. */
const TICKET_IMAGE_FOLDER = "tickets";

export const TICKET_QUERY: EntityQueryConfig = {
  alias: "ticket",
  restrictedFields: ["createdBy.password", "assignedTo.password"],
  searchable: [
    "title",
    "description",
    "createdBy.email",
    "createdBy.fullName",
  ],
  sortable: ["createdAt", "updatedAt", "status", "priority"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(ticketListQuerySchema),
};

const TICKET_REPLY_QUERY: EntityQueryConfig = {
  alias: "reply",
  restrictedFields: ["createdBy.password"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "ASC" },
  filters: {
    ticketId: { type: "eq", column: "ticketId" },
  },
};

const RELATIONS = ["createdBy", "assignedTo"];

/**
 * Support tickets (Payback `tickets`): a business owner raises them, the
 * platform owner works them. The platform owner sees every ticket; a business
 * owner sees tickets created by themselves or their paired subdomain admin
 * (`refUserId`). Internal replies are platform-only.
 */
@Injectable()
export class TicketsService implements OnModuleInit {
  private readonly logger = new Logger(TicketsService.name);
  private readonly tickets: IBoundEntityService<TicketEntity>;
  private readonly replies: IBoundEntityService<TicketReplyEntity>;

  constructor(
    entityService: EntityService,
    private readonly files: FileUploadService,
    private readonly events: EventService,
  ) {
    this.tickets = entityService.bind(TicketEntity, TICKET_QUERY);
    this.replies = entityService.bind(TicketReplyEntity, TICKET_REPLY_QUERY);
    ActivityLogRegistry.register({
      module: "tickets",
      endpoints: ["/api/tickets", "/api/ticket-replies"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  onModuleInit(): void {
    DomainEventRegistry.register({
      module: "tickets",
      events: {
        endpoint: ["/api/tickets", "/api/ticket-replies"],
        source: "ticket",
        operations: ["created", "replied"],
      },
    });
  }

  list(query: TTicketListQuery): Promise<IPaginatedResponse<ITicket>> {
    return this.tickets.list(
      { ...query, _relations: query._relations ?? RELATIONS },
    );
  }

  /** The list page's figures, over the tickets its filters match. */
  stats(query: TTicketListQuery) {
    const status = (value: ETicketStatus) =>
      countWhere(`"ticket"."status" = '${value}'`);
    return this.tickets.stats(
      query,
      {
        open: status(ETicketStatus.OPEN),
        closed: status(ETicketStatus.CLOSED),
      },
    );
  }

  async get(id: string): Promise<ITicket> {
    const row = await this.tickets.get(id, { _relations: RELATIONS });
    if (!row) throw new NotFoundException("Ticket not found");
    return row;
  }

  async create(input: TCreateTicketData): Promise<TCreateTicketResponse> {
    const row = await this.tickets.create({
      title: input.title,
      description: sanitizeTicketHtml(input.description),
      category: input.category,
      priority: input.priority,
      status: ETicketStatus.OPEN,
    });
    this.logger.log(`Ticket created: ${row.id}`);
    this.events.emitEntity({
      source: "ticket",
      operation: "created",
      entity: row,
    });
    return { message: "Ticket created successfully", id: row.id };
  }

  /** Stamps `resolvedAt` / `closedAt` the first time a ticket reaches them. */
  async update(id: string, input: TUpdateTicketData): Promise<IMessageResponse> {
    const existing = await this.get(id);
    const { status, assignedToUserId, ...text } = input;
    if ((status || assignedToUserId !== undefined) && !this.isPlatformOwner()) {
      throw new ForbiddenException("Only the platform can change status or assignment");
    }
    await this.tickets.update(
      id,
      {
        ...text,
        ...(text.description !== undefined && {
          description: sanitizeTicketHtml(text.description),
        }),
        ...(status && { status }),
        ...(assignedToUserId !== undefined && { assignedToUserId }),
        ...(status === ETicketStatus.RESOLVED &&
          existing.status !== ETicketStatus.RESOLVED && { resolvedAt: new Date() }),
        ...(status === ETicketStatus.CLOSED &&
          existing.status !== ETicketStatus.CLOSED && { closedAt: new Date() }),
      },
      undefined,
      { },
    );
    return { message: "Ticket updated successfully" };
  }

  /**
   * Stores an image for the rich-text editor and returns its public URL.
   * Goes through the ticket route so business owners don't need `files:create`.
   */
  async uploadImage(
    file: Express.Multer.File,
  ): Promise<TCreateTicketResponse & { url: string }> {
    const row = await this.files.createFile({ folder: TICKET_IMAGE_FOLDER }, file);
    return { message: "Image uploaded", id: row.id, url: row.url };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.get(id);
    await this.tickets.softDelete(id, undefined, {});
    return { message: "Ticket deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.tickets.restore(id, {});
    return { message: "Ticket restored successfully" };
  }

  /** Replies on one ticket — internal notes hidden from the business side. */
  async listReplies(
    query: TTicketReplyListQuery,
  ): Promise<IPaginatedResponse<ITicketReply>> {
    await this.get(query.ticketId);
    return this.replies.list(
      { ...query, _relations: ["createdBy"] },
      this.isPlatformOwner()
        ? { access: [] }
        : {
            access: {
              type: "custom",
              apply: (qb, alias) => qb.andWhere(`${alias}.isInternal = false`),
            },
          },
    );
  }

  async reply(input: TCreateTicketReplyData): Promise<TCreateTicketResponse> {
    const ticket = await this.get(input.ticketId);
    const row = await this.replies.create({
      ticketId: ticket.id,
      message: input.message,
      // Only the platform can leave internal notes.
      isInternal: this.isPlatformOwner() ? input.isInternal : false,
    });
    this.events.emitEntity({
      source: "ticket",
      operation: "replied",
      entity: row,
      entityId: ticket.id,
      data: {
        ticketTitle: ticket.title,
        ticketOwnerId: ticket.createdByUserId,
      },
    });
    return { message: "Reply added", id: row.id };
  }

  async removeReply(id: string): Promise<IMessageResponse> {
    const row = await this.replies.get(id, { access: [] });
    if (!row) throw new NotFoundException("Reply not found");
    await this.get(row.ticketId);
    if (!this.isPlatformOwner() && row.createdByUserId !== RequestContext.get("userId")) {
      throw new ForbiddenException("You can only delete your own replies");
    }
    await this.replies.softDelete(id, undefined, { });
    return { message: "Reply deleted" };
  }

  private isPlatformOwner(): boolean {
    return RequestContext.get("userLevel") === EUserLevels.PLATFORM_OWNER;
  }

}
