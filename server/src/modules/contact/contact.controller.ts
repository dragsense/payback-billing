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
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  contactListQuerySchema,
  createContactSchema,
  updateContactSchema,
  type IContact,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TContactListQuery,
  type TCreateContactData,
  type TUpdateContactData,
} from "@payback-billing/contracts";
import { Public, RequireUserLevels } from "../../common/auth";
import { RateLimit } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { ContactService } from "./contact.service";

/** Submitting is public (the website form); reading leads is platform-owner only. */
@ApiTags("Contact")
@Controller("contact")
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Public()
  @Post()
  @RateLimit({ limit: 5, windowSec: 3600, by: "ip" })
  @HttpCode(200)
  submit(
    @Body(new ZodValidationPipe(createContactSchema)) body: TCreateContactData,
  ): Promise<IMessageResponse> {
    return this.contact.submit(body);
  }

  @ApiBearerAuth("access-token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Get()
  list(
    @Query(new ZodValidationPipe(contactListQuerySchema)) query: TContactListQuery,
  ): Promise<IPaginatedResponse<IContact>> {
    return this.contact.list(query);
  }

  /** Declared before `:id` so the literal path is not read as an id. */
  @ApiBearerAuth("access-token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Get("stats")
  stats(
    @Query(new ZodValidationPipe(contactListQuerySchema)) query: TContactListQuery,
  ): Promise<IListStats> {
    return this.contact.stats(query);
  }

  @ApiBearerAuth("access-token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Patch(":id/restore")
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.contact.restore(id);
  }

  @ApiBearerAuth("access-token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateContactSchema)) body: TUpdateContactData,
  ): Promise<IMessageResponse> {
    return this.contact.update(id, body);
  }

  @ApiBearerAuth("access-token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.contact.remove(id);
  }
}
