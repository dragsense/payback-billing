import { ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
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
  ENotificationPriority,
  ENotificationType,
  ETicketPriority,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
  type IEntityMutationOptions,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { NotificationDispatcher } from "../../common/base";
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
export class TicketsService {
  private readonly logger = new Logger(TicketsService.name);
  private readonly tickets: IBoundEntityService<TicketEntity>;
  private readonly replies: IBoundEntityService<TicketReplyEntity>;

  constructor(
    entityService: EntityService,
    private readonly files: FileUploadService,
    private readonly notifications: NotificationDispatcher,
  ) {
    this.tickets = entityService.bind(TicketEntity, TICKET_QUERY);
    this.replies = entityService.bind(TicketReplyEntity, TICKET_REPLY_QUERY);
    ActivityLogRegistry.register({
      module: "tickets",
      endpoints: ["/api/tickets", "/api/ticket-replies"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TTicketListQuery): Promise<IPaginatedResponse<ITicket>> {
    return this.tickets.list(
      { ...query, _relations: query._relations ?? RELATIONS },
      this.scope(),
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
        inProgress: status(ETicketStatus.IN_PROGRESS),
        pending: status(ETicketStatus.PENDING),
        resolved: status(ETicketStatus.RESOLVED),
        closed: status(ETicketStatus.CLOSED),
      },
      this.scope(),
    );
  }

  async get(id: string): Promise<ITicket> {
    const row = await this.tickets.get(id, { ...this.scope(), _relations: RELATIONS });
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
    // A new ticket is a request for help — it goes to whoever answers them.
    await this.notifications.notify({
      recipients: await this.notifications.platformOwners(),
      title: "New support ticket",
      message: `"${row.title}" was opened (${row.priority} priority).`,
      type: ENotificationType.INFO,
      priority:
        row.priority === ETicketPriority.URGENT ||
        row.priority === ETicketPriority.HIGH
          ? ENotificationPriority.HIGH
          : ENotificationPriority.NORMAL,
      entityType: "ticket",
      metadata: { ticketId: row.id, event: "created" },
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
      { access: [] },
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
    await this.tickets.softDelete(id, undefined, { access: [] });
    return { message: "Ticket deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.tickets.restore(id, { access: [] });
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
    // A reply goes to the other side of the conversation: support's answer to
    // whoever opened the ticket, the customer's reply to support. An internal
    // note stays with support and is never announced to the customer.
    await this.notifications.notify({
      recipients: [
        ...(row.isInternal ? [] : [ticket.createdByUserId]),
        ...(await this.notifications.platformOwners()),
      ],
      title: row.isInternal ? "Internal note on a ticket" : "New reply on a ticket",
      message: `"${ticket.title}": ${this.excerpt(input.message)}`,
      type: ENotificationType.INFO,
      priority: ENotificationPriority.NORMAL,
      entityType: "ticket",
      metadata: { ticketId: ticket.id, replyId: row.id, event: "reply" },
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
    await this.replies.softDelete(id, undefined, { access: [] });
    return { message: "Reply deleted" };
  }

  /** First line of a reply, short enough for a notification. */
  private excerpt(message: string): string {
    const text = message.replace(/\s+/g, " ").trim();
    return text.length > 140 ? `${text.slice(0, 137)}…` : text;
  }

  private isPlatformOwner(): boolean {
    return RequestContext.get("userLevel") === EUserLevels.PLATFORM_OWNER;
  }

  /** Business owners only see their own (and their paired admin's) tickets. */
  private scope(): IEntityMutationOptions {
    if (this.isPlatformOwner()) return { access: [] };
    const me = RequestContext.get("userId");
    return {
      access: {
        type: "custom",
        apply: (qb, alias) =>
          qb
            .leftJoin(`${alias}.createdBy`, "_ticketOwner")
            .andWhere(
              "(_ticketOwner.id = :ticketOwnerId OR _ticketOwner.refUserId = :ticketOwnerId)",
              { ticketOwnerId: me },
            ),
      },
    };
  }
}
