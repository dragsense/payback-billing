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
  EResource,
  ESubscriptionFeatures,
  createPurchaseSchema,
  purchaseListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPurchase,
  type TCreatePurchaseData,
  type TCreatePurchaseResponse,
  type TPurchaseListQuery,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PurchasesService } from "./purchases.service";

@ApiTags("Purchases")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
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

  @Patch(":id/receive")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.UPDATE,
  })
  receive(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.purchases.receive(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.UPDATE,
  })
  cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.purchases.cancel(id);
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

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.purchases.restore(id);
  }
}
