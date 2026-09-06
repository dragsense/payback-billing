import {
  Body,
  Controller,
  Get,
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
  createPurchaseSchema,
  purchaseListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreatePurchaseData,
  type TCreatePurchaseResponse,
  type TPurchaseListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PurchasesService } from "./purchases.service";
import { PurchaseEntity } from "./entities";

@ApiTags("Purchases")
@ApiBearerAuth("access-token")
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
  ): Promise<IPaginatedResponse<PurchaseEntity>> {
    return this.purchases.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.PURCHASES,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<PurchaseEntity> {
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
}
