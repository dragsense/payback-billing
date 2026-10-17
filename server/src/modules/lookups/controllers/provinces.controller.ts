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
  createProvinceSchema,
  updateProvinceSchema,
  lookupListQuerySchema,
  type IMessageResponse,
  type IListStats,
  type IPaginatedResponse,
  type IProvince,
  type TCreateLookupValueResponse,
  type TCreateProvinceData,
  type TUpdateProvinceData,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { ProvincesService } from "../services";

@ApiTags("Lookups — Provinces")
@ApiBearerAuth("access-token")
// Platform owner manages; reads are open to all, and an admin may add a value.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
@Controller("provinces")
export class ProvincesController {
  constructor(private readonly provinces: ProvincesService) {}

  /** `?countryId=…` narrows to one country — what the province picker sends. */
  @Get()
  @MaxUserLevel(EUserLevels.CLIENT)
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<IProvince>> {
    return this.provinces.list(query);
  }

  /** Declared before the `:id` routes so the literal path is not read as an id. */
  @Get("stats")
  @MaxUserLevel(EUserLevels.CLIENT)
  stats(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IListStats> {
    return this.provinces.stats(query);
  }

  @Post()
  // Lifts the class ceiling; the allowed levels then pick who exactly.
  @MaxUserLevel(EUserLevels.ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  create(
    @Body(new ZodValidationPipe(createProvinceSchema))
    body: TCreateProvinceData,
  ): Promise<TCreateLookupValueResponse> {
    return this.provinces.create(body.value, body.countryId);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProvinceSchema))
    body: TUpdateProvinceData,
  ): Promise<TCreateLookupValueResponse> {
    return this.provinces.update(id, body.value, body.countryId);
  }

  @Delete(":id")
  @HttpCode(200)
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.provinces.remove(id);
  }

  @Patch(":id/restore")
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.provinces.restore(id);
  }
}
