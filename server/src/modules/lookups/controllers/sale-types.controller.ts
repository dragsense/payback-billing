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
  lookupListQuerySchema,
  type IMessageResponse,
  type ISaleType,
  type IPaginatedResponse,
  type TCreateSaleTypeData,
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
