import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  createLookupValueSchema,
  updateLookupValueSchema,
  lookupListQuerySchema,
  type IMessageResponse,
  type IUom,
  type IListStats,
  type IPaginatedResponse,
  type TCreateLookupValueData,
  type TCreateLookupValueResponse,
  type TUpdateLookupValueData,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { UomsService } from "../services";

@ApiTags("Lookups — UOMs")
@ApiBearerAuth("access-token")
// Platform owner manages; reads are open to all, and an admin may add a value.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
@Controller("uoms")
export class UomsController {
  constructor(private readonly uoms: UomsService) {}

  @Get()
  @MaxUserLevel(EUserLevels.CLIENT)
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<IUom>> {
    return this.uoms.list(query);
  }

  /** Declared before the `:id` routes so the literal path is not read as an id. */
  @Get("stats")
  @MaxUserLevel(EUserLevels.CLIENT)
  stats(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IListStats> {
    return this.uoms.stats(query);
  }

  @Post()
  // Lifts the class ceiling; the allowed levels then pick who exactly.
  @MaxUserLevel(EUserLevels.ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  create(
    @Body(new ZodValidationPipe(createLookupValueSchema))
    body: TCreateLookupValueData,
  ): Promise<TCreateLookupValueResponse> {
    return this.uoms.create(body.value);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLookupValueSchema))
    body: TUpdateLookupValueData,
  ): Promise<TCreateLookupValueResponse> {
    return this.uoms.update(id, body.value);
  }

  @Delete(":id")
  @HttpCode(200)
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.uoms.remove(id);
  }

  @Patch(":id/restore")
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.uoms.restore(id);
  }
}
