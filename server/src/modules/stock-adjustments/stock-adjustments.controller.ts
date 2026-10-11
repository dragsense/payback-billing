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
  cancelStockAdjustmentSchema,
  createStockAdjustmentSchema,
  stockAdjustmentListQuerySchema,
  updateStockAdjustmentSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockAdjustment,
  type TCancelStockAdjustmentData,
  type TCreateStockAdjustmentData,
  type TCreateStockAdjustmentResponse,
  type TPostStockAdjustmentResponse,
  type TStockAdjustmentListQuery,
  type TUpdateStockAdjustmentData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { StockAdjustmentsService } from "./stock-adjustments.service";

@ApiTags("Stock adjustments")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("stock-adjustments")
export class StockAdjustmentsController {
  constructor(private readonly adjustments: StockAdjustmentsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(stockAdjustmentListQuerySchema))
    query: TStockAdjustmentListQuery,
  ): Promise<IPaginatedResponse<IStockAdjustment>> {
    return this.adjustments.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(stockAdjustmentListQuerySchema))
    query: TStockAdjustmentListQuery,
  ): Promise<IListStats> {
    return this.adjustments.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IStockAdjustment> {
    return this.adjustments.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createStockAdjustmentSchema))
    body: TCreateStockAdjustmentData,
  ): Promise<TCreateStockAdjustmentResponse> {
    return this.adjustments.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStockAdjustmentSchema))
    body: TUpdateStockAdjustmentData,
  ): Promise<TCreateStockAdjustmentResponse> {
    return this.adjustments.update(id, body);
  }

  /** Above the approval limit, a poster without `approve` only submits it. */
  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionExtraAction.POST,
  })
  post(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<TPostStockAdjustmentResponse> {
    return this.adjustments.post(id);
  }

  @Patch(":id/approve")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionExtraAction.APPROVE,
  })
  approve(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.adjustments.approve(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelStockAdjustmentSchema))
    body: TCancelStockAdjustmentData,
  ): Promise<IMessageResponse> {
    return this.adjustments.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.STOCK_ADJUSTMENTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.adjustments.remove(id);
  }
}
