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
  createRateSchema,
  updateRateSchema,
  lookupListQuerySchema,
  type IMessageResponse,
  type IRate,
  type IListStats,
  type IPaginatedResponse,
  type TCreateLookupValueResponse,
  type TCreateRateData,
  type TUpdateRateData,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { RatesService } from "../services";

@ApiTags("Lookups — Rates")
@ApiBearerAuth("access-token")
// Platform owner manages; reads are open to all, and an admin may add a value.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
@Controller("rates")
export class RatesController {
  constructor(private readonly rates: RatesService) {}

  @Get()
  @MaxUserLevel(EUserLevels.CLIENT)
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<IRate>> {
    return this.rates.list(query);
  }

  /** Declared before the `:id` routes so the literal path is not read as an id. */
  @Get("stats")
  @MaxUserLevel(EUserLevels.CLIENT)
  stats(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IListStats> {
    return this.rates.stats(query);
  }

  @Post()
  // Lifts the class ceiling; the allowed levels then pick who exactly.
  @MaxUserLevel(EUserLevels.ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  create(
    @Body(new ZodValidationPipe(createRateSchema)) body: TCreateRateData,
  ): Promise<TCreateLookupValueResponse> {
    return this.rates.create(String(body.value));
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateRateSchema)) body: TUpdateRateData,
  ): Promise<TCreateLookupValueResponse> {
    return this.rates.update(
      id,
      body.value === undefined ? undefined : String(body.value),
    );
  }

  @Delete(":id")
  @HttpCode(200)
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.rates.remove(id);
  }

  @Patch(":id/restore")
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.rates.restore(id);
  }
}
