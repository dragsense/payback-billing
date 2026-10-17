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
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  ESubscriptionFeatures,
  cancelOpeningStockSchema,
  createOpeningStockSchema,
  openingStockListQuerySchema,
  updateOpeningStockSchema,
  type IListStats,
  type IMessageResponse,
  type IOpeningStock,
  type IPaginatedResponse,
  type TCancelOpeningStockData,
  type TCreateOpeningStockData,
  type TCreateOpeningStockResponse,
  type TOpeningStockListQuery,
  type TUpdateOpeningStockData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { OpeningStocksService } from "./opening-stocks.service";

@ApiTags("Opening stock")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("opening-stocks")
export class OpeningStocksController {
  constructor(private readonly openingStocks: OpeningStocksService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(openingStockListQuerySchema))
    query: TOpeningStockListQuery,
  ): Promise<IPaginatedResponse<IOpeningStock>> {
    return this.openingStocks.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(openingStockListQuerySchema))
    query: TOpeningStockListQuery,
  ): Promise<IListStats> {
    return this.openingStocks.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IOpeningStock> {
    return this.openingStocks.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createOpeningStockSchema))
    body: TCreateOpeningStockData,
  ): Promise<TCreateOpeningStockResponse> {
    return this.openingStocks.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateOpeningStockSchema))
    body: TUpdateOpeningStockData,
  ): Promise<TCreateOpeningStockResponse> {
    return this.openingStocks.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.openingStocks.post(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelOpeningStockSchema))
    body: TCancelOpeningStockData,
  ): Promise<IMessageResponse> {
    return this.openingStocks.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.OPENING_STOCKS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.openingStocks.remove(id);
  }
}
