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
  cancelGoodsReceiptSchema,
  createGoodsReceiptSchema,
  goodsReceiptListQuerySchema,
  pendingGoodsReceiptItemsQuerySchema,
  updateGoodsReceiptSchema,
  type IGoodsReceipt,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPendingGoodsReceiptItem,
  type TCancelGoodsReceiptData,
  type TCreateGoodsReceiptData,
  type TCreateGoodsReceiptResponse,
  type TGoodsReceiptListQuery,
  type TPendingGoodsReceiptItemsQuery,
  type TUpdateGoodsReceiptData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { GoodsReceiptsService } from "./goods-receipts.service";

@ApiTags("Goods receipts")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("goods-receipts")
export class GoodsReceiptsController {
  constructor(private readonly goodsReceipts: GoodsReceiptsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(goodsReceiptListQuerySchema))
    query: TGoodsReceiptListQuery,
  ): Promise<IPaginatedResponse<IGoodsReceipt>> {
    return this.goodsReceipts.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(goodsReceiptListQuerySchema))
    query: TGoodsReceiptListQuery,
  ): Promise<IListStats> {
    return this.goodsReceipts.stats(query);
  }

  /** Received and not yet invoiced — declared before `:id` so it wins. */
  @Get("pending-items")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.READ,
  })
  pendingItems(
    @Query(new ZodValidationPipe(pendingGoodsReceiptItemsQuerySchema))
    query: TPendingGoodsReceiptItemsQuery,
  ): Promise<IPendingGoodsReceiptItem[]> {
    return this.goodsReceipts.pendingItems(query.supplierId);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IGoodsReceipt> {
    return this.goodsReceipts.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createGoodsReceiptSchema))
    body: TCreateGoodsReceiptData,
  ): Promise<TCreateGoodsReceiptResponse> {
    return this.goodsReceipts.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateGoodsReceiptSchema))
    body: TUpdateGoodsReceiptData,
  ): Promise<TCreateGoodsReceiptResponse> {
    return this.goodsReceipts.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.goodsReceipts.post(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelGoodsReceiptSchema))
    body: TCancelGoodsReceiptData,
  ): Promise<IMessageResponse> {
    return this.goodsReceipts.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.GOODS_RECEIPTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.goodsReceipts.remove(id);
  }
}
