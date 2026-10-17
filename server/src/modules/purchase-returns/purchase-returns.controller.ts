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
  applyPurchaseReturnCreditSchema,
  cancelPurchaseReturnSchema,
  createPurchaseReturnSchema,
  purchaseReturnListQuerySchema,
  updatePurchaseReturnSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPurchaseReturn,
  type TApplyPurchaseReturnCreditData,
  type TCancelPurchaseReturnData,
  type TCreatePurchaseReturnData,
  type TCreatePurchaseReturnResponse,
  type TPurchaseReturnListQuery,
  type TUpdatePurchaseReturnData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PurchaseReturnsService } from "./purchase-returns.service";

@ApiTags("Purchase returns")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("purchase-returns")
export class PurchaseReturnsController {
  constructor(private readonly returns: PurchaseReturnsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(purchaseReturnListQuerySchema))
    query: TPurchaseReturnListQuery,
  ): Promise<IPaginatedResponse<IPurchaseReturn>> {
    return this.returns.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(purchaseReturnListQuerySchema))
    query: TPurchaseReturnListQuery,
  ): Promise<IListStats> {
    return this.returns.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IPurchaseReturn> {
    return this.returns.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createPurchaseReturnSchema))
    body: TCreatePurchaseReturnData,
  ): Promise<TCreatePurchaseReturnResponse> {
    return this.returns.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePurchaseReturnSchema))
    body: TUpdatePurchaseReturnData,
  ): Promise<TCreatePurchaseReturnResponse> {
    return this.returns.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.returns.post(id);
  }

  /** Sets the return's credit against an invoice — the same grant as posting. */
  @Patch(":id/apply-credit")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionExtraAction.POST,
  })
  applyCredit(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(applyPurchaseReturnCreditSchema))
    body: TApplyPurchaseReturnCreditData,
  ): Promise<IMessageResponse> {
    return this.returns.applyCredit(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelPurchaseReturnSchema))
    body: TCancelPurchaseReturnData,
  ): Promise<IMessageResponse> {
    return this.returns.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.PURCHASE_RETURNS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.returns.remove(id);
  }
}
