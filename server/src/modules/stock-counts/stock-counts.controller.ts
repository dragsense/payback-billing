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
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  ESubscriptionFeatures,
  addStockCountItemSchema,
  cancelStockCountSchema,
  createStockCountSchema,
  stockCountListQuerySchema,
  updateStockCountSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockCount,
  type TAddStockCountItemData,
  type TCancelStockCountData,
  type TCreateStockCountData,
  type TCreateStockCountResponse,
  type TPostStockCountResponse,
  type TStockCountListQuery,
  type TUpdateStockCountData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { StockCountsService } from "./stock-counts.service";

@ApiTags("Stock counts")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("stock-counts")
export class StockCountsController {
  constructor(private readonly counts: StockCountsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(stockCountListQuerySchema))
    query: TStockCountListQuery,
  ): Promise<IPaginatedResponse<IStockCount>> {
    return this.counts.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(stockCountListQuerySchema))
    query: TStockCountListQuery,
  ): Promise<IListStats> {
    return this.counts.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IStockCount> {
    return this.counts.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createStockCountSchema))
    body: TCreateStockCountData,
  ): Promise<TCreateStockCountResponse> {
    return this.counts.create(body);
  }

  /** Entering what was counted. */
  @Patch(":id")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStockCountSchema))
    body: TUpdateStockCountData,
  ): Promise<TCreateStockCountResponse> {
    return this.counts.update(id, body);
  }

  @Post(":id/items")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.UPDATE,
  })
  addItem(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(addStockCountItemSchema))
    body: TAddStockCountItemData,
  ): Promise<IMessageResponse> {
    return this.counts.addItem(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionExtraAction.POST,
  })
  post(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<TPostStockCountResponse> {
    return this.counts.post(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelStockCountSchema))
    body: TCancelStockCountData,
  ): Promise<IMessageResponse> {
    return this.counts.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.STOCK_COUNTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.counts.remove(id);
  }
}
