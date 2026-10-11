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
  type ICountry,
  type IListStats,
  type IPaginatedResponse,
  type TCreateLookupValueData,
  type TCreateLookupValueResponse,
  type TUpdateLookupValueData,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { CountriesService } from "../services";

@ApiTags("Lookups — Countries")
@ApiBearerAuth("access-token")
@Controller("countries")
export class CountriesController {
  constructor(private readonly countries: CountriesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<ICountry>> {
    return this.countries.list(query);
  }

  /** Declared before the `:id` routes so the literal path is not read as an id. */
  @Get("stats")
  stats(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IListStats> {
    return this.countries.stats(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createLookupValueSchema))
    body: TCreateLookupValueData,
  ): Promise<TCreateLookupValueResponse> {
    return this.countries.create(body.value);
  }

  @Patch(":id")
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLookupValueSchema))
    body: TUpdateLookupValueData,
  ): Promise<TCreateLookupValueResponse> {
    return this.countries.update(id, body.value);
  }

  @Delete(":id")
  @HttpCode(200)
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.countries.remove(id);
  }

  @Patch(":id/restore")
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.countries.restore(id);
  }
}
