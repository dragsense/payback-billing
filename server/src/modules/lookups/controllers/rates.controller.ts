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
  lookupListQuerySchema,
  type IMessageResponse,
  type IRate,
  type IPaginatedResponse,
  type TCreateLookupValueResponse,
  type TCreateRateData,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { RatesService } from "../services";

@ApiTags("Lookups — Rates")
@ApiBearerAuth("access-token")
@Controller("rates")
export class RatesController {
  constructor(private readonly rates: RatesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<IRate>> {
    return this.rates.list(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createRateSchema)) body: TCreateRateData,
  ): Promise<TCreateLookupValueResponse> {
    return this.rates.create(String(body.value));
  }

  @Delete(":id")
  @HttpCode(200)
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.rates.remove(id);
  }

  @Patch(":id/restore")
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.rates.restore(id);
  }
}
