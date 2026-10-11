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
  createSaleTypeSchema,
  updateSaleTypeSchema,
  lookupListQuerySchema,
  type IMessageResponse,
  type ISaleType,
  type IListStats,
  type IPaginatedResponse,
  type TCreateSaleTypeData,
  type TUpdateSaleTypeData,
  type TCreateLookupValueResponse,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { MaxUserLevel } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { SaleTypesService } from "../services";

@ApiTags("Lookups — Sale types")
@ApiBearerAuth("access-token")
@Controller("sale-types")
export class SaleTypesController {
  constructor(private readonly saleTypes: SaleTypesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IPaginatedResponse<ISaleType>> {
    return this.saleTypes.list(query) as Promise<
      IPaginatedResponse<ISaleType>
    >;
  }

  /** Declared before the `:id` routes so the literal path is not read as an id. */
  @Get("stats")
  stats(
    @Query(new ZodValidationPipe(lookupListQuerySchema))
    query: TLookupListQuery,
  ): Promise<IListStats> {
    return this.saleTypes.stats(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createSaleTypeSchema))
    body: TCreateSaleTypeData,
  ): Promise<TCreateLookupValueResponse> {
    return this.saleTypes.create(body.value, {
      registeredSerialNo: body.registeredSerialNo ?? null,
      unregisteredSerialNo: body.unregisteredSerialNo ?? null,
      rule: body.rule ?? null,
    });
  }

  /**
   * Only the keys actually sent are written, so clearing a serial number (which
   * arrives as `null`) is distinguishable from not touching it at all.
   */
  @Patch(":id")
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSaleTypeSchema))
    body: TUpdateSaleTypeData,
  ): Promise<TCreateLookupValueResponse> {
    const extra: Record<string, unknown> = {};
    if ("registeredSerialNo" in body) {
      extra.registeredSerialNo = body.registeredSerialNo ?? null;
    }
    if ("unregisteredSerialNo" in body) {
      extra.unregisteredSerialNo = body.unregisteredSerialNo ?? null;
    }
    if ("rule" in body) extra.rule = body.rule ?? null;

    return this.saleTypes.update(id, body.value, extra);
  }

  @Delete(":id")
  @HttpCode(200)
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.saleTypes.remove(id);
  }

  @Patch(":id/restore")
  @MaxUserLevel(EUserLevels.PLATFORM_OWNER)
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.saleTypes.restore(id);
  }
}
