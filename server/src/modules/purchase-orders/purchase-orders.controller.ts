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
  cancelPurchaseOrderSchema,
  createPurchaseOrderSchema,
  pendingPurchaseOrderItemsQuerySchema,
  purchaseOrderListQuerySchema,
  updatePurchaseOrderSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPendingPurchaseOrderItem,
  type IPurchaseOrder,
  type TCancelPurchaseOrderData,
  type TCreatePurchaseOrderData,
  type TCreatePurchaseOrderResponse,
  type TPendingPurchaseOrderItemsQuery,
  type TPurchaseOrderListQuery,
  type TUpdatePurchaseOrderData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PurchaseOrdersService } from "./purchase-orders.service";

@ApiTags("Purchase orders")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("purchase-orders")
export class PurchaseOrdersController {
  constructor(private readonly orders: PurchaseOrdersService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(purchaseOrderListQuerySchema))
    query: TPurchaseOrderListQuery,
  ): Promise<IPaginatedResponse<IPurchaseOrder>> {
    return this.orders.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(purchaseOrderListQuerySchema))
    query: TPurchaseOrderListQuery,
  ): Promise<IListStats> {
    return this.orders.stats(query);
  }

  /** Ordered and not yet received — declared before `:id` so it wins. */
  @Get("pending-items")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.READ,
  })
  pendingItems(
    @Query(new ZodValidationPipe(pendingPurchaseOrderItemsQuerySchema))
    query: TPendingPurchaseOrderItemsQuery,
  ): Promise<IPendingPurchaseOrderItem[]> {
    return this.orders.pendingItems(query.supplierId);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IPurchaseOrder> {
    return this.orders.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createPurchaseOrderSchema))
    body: TCreatePurchaseOrderData,
  ): Promise<TCreatePurchaseOrderResponse> {
    return this.orders.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePurchaseOrderSchema))
    body: TUpdatePurchaseOrderData,
  ): Promise<TCreatePurchaseOrderResponse> {
    return this.orders.update(id, body);
  }

  /**
   * Whoever may edit an order may approve a small one; above the business's
   * approval limit the service also asks for `purchase_orders:approve`.
   */
  @Patch(":id/approve")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.UPDATE,
  })
  approve(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.orders.approve(id);
  }

  @Patch(":id/close")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.UPDATE,
  })
  close(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.orders.close(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelPurchaseOrderSchema))
    body: TCancelPurchaseOrderData,
  ): Promise<IMessageResponse> {
    return this.orders.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.orders.remove(id);
  }
}
