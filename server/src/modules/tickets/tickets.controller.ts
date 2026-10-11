import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { memoryStorage } from "multer";
import {
  EUserLevels,
  createTicketReplySchema,
  createTicketSchema,
  ticketListQuerySchema,
  ticketReplyListQuerySchema,
  updateTicketSchema,
  type IMessageResponse,
  type IListStats,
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
import { RequireUserLevels } from "../../common/auth";
import { FileValidationPipe } from "../../common/file-upload";
import { ZodValidationPipe } from "../../common/validation";
import { TicketsService } from "./tickets.service";

/** Platform owner + business owner only, as in Payback. */
@ApiTags("Tickets")
@ApiBearerAuth("access-token")
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
@Controller("tickets")
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(ticketListQuerySchema)) query: TTicketListQuery,
  ): Promise<IPaginatedResponse<ITicket>> {
    return this.tickets.list(query);
  }

  /** Declared before `:id` so the literal path is not read as an id. */
  @Get("stats")
  stats(
    @Query(new ZodValidationPipe(ticketListQuerySchema)) query: TTicketListQuery,
  ): Promise<IListStats> {
    return this.tickets.stats(query);
  }

  @Get(":id")
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ITicket> {
    return this.tickets.get(id);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createTicketSchema)) body: TCreateTicketData,
  ): Promise<TCreateTicketResponse> {
    return this.tickets.create(body);
  }

  /** Image for the description editor → `{ url }` to embed. SVG excluded (can carry script). */
  @Post("images")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage() }))
  uploadImage(
    @UploadedFile(
      new FileValidationPipe({
        maxSize: 5 * 1024 * 1024,
        minSize: 1,
        required: true,
        allowedMimeTypes: ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"],
      }),
    )
    file: Express.Multer.File,
  ): Promise<TCreateTicketResponse & { url: string }> {
    return this.tickets.uploadImage(file);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTicketSchema)) body: TUpdateTicketData,
  ): Promise<IMessageResponse> {
    return this.tickets.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.tickets.remove(id);
  }

  @Patch(":id/restore")
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.tickets.restore(id);
  }
}

/** Replies are their own resource (`ticket-replies`), like Payback. */
@ApiTags("Tickets")
@ApiBearerAuth("access-token")
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
@Controller("ticket-replies")
export class TicketRepliesController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(ticketReplyListQuerySchema))
    query: TTicketReplyListQuery,
  ): Promise<IPaginatedResponse<ITicketReply>> {
    return this.tickets.listReplies(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createTicketReplySchema))
    body: TCreateTicketReplyData,
  ): Promise<TCreateTicketResponse> {
    return this.tickets.reply(body);
  }

  @Delete(":id")
  @HttpCode(200)
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.tickets.removeReply(id);
  }
}
