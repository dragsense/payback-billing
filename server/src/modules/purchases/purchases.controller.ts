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
  cancelPurchaseSchema,
  createPurchaseSchema,
  outstandingPurchasesQuerySchema,
  purchaseListQuerySchema,
  updatePurchaseSchema,
  type IListStats,
  type IMessageResponse,
  type IOutstandingPurchase,
  type IPaginatedResponse,
  type IPurchase,
  type TCancelPurchaseData,
  type TCreatePurchaseData,
  type TCreatePurchaseResponse,
  type TOutstandingPurchasesQuery,
  type TPostPurchaseResponse,
  type TPurchaseListQuery,
  type TUpdatePurchaseData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PurchasesService } from "./purchases.service";

@ApiTags("Purchases")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("purchases")
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(purchaseListQuerySchema))
    query: TPurchaseListQuery,
  ): Promise<IPaginatedResponse<IPurchase>> {
    return this.purchases.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(purchaseListQuerySchema))
    query: TPurchaseListQuery,
  ): Promise<IListStats> {
    return this.purchases.stats(query);
  }

  /** Unpaid invoices of one supplier — declared before `:id` so it wins. */
  @Get("outstanding")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.READ,
  })
  outstanding(
    @Query(new ZodValidationPipe(outstandingPurchasesQuerySchema))
    query: TOutstandingPurchasesQuery,
  ): Promise<IOutstandingPurchase[]> {
    return this.purchases.outstanding(query.supplierId, query.currency);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IPurchase> {
    return this.purchases.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createPurchaseSchema))
    body: TCreatePurchaseData,
  ): Promise<TCreatePurchaseResponse> {
    return this.purchases.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePurchaseSchema))
    body: TUpdatePurchaseData,
  ): Promise<TCreatePurchaseResponse> {
    return this.purchases.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<TPostPurchaseResponse> {
    return this.purchases.post(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelPurchaseSchema))
    body: TCancelPurchaseData,
  ): Promise<IMessageResponse> {
    return this.purchases.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.purchases.remove(id);
  }
}
