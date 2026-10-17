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
  allocateSupplierPaymentSchema,
  cancelSupplierPaymentSchema,
  createSupplierPaymentSchema,
  supplierPaymentListQuerySchema,
  updateSupplierPaymentSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type ISupplierPayment,
  type TAllocateSupplierPaymentData,
  type TCancelSupplierPaymentData,
  type TCreateSupplierPaymentData,
  type TCreateSupplierPaymentResponse,
  type TSupplierPaymentListQuery,
  type TUpdateSupplierPaymentData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { SupplierPaymentsService } from "./supplier-payments.service";

@ApiTags("Supplier payments")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("supplier-payments")
export class SupplierPaymentsController {
  constructor(private readonly payments: SupplierPaymentsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(supplierPaymentListQuerySchema))
    query: TSupplierPaymentListQuery,
  ): Promise<IPaginatedResponse<ISupplierPayment>> {
    return this.payments.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(supplierPaymentListQuerySchema))
    query: TSupplierPaymentListQuery,
  ): Promise<IListStats> {
    return this.payments.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ISupplierPayment> {
    return this.payments.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createSupplierPaymentSchema))
    body: TCreateSupplierPaymentData,
  ): Promise<TCreateSupplierPaymentResponse> {
    return this.payments.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSupplierPaymentSchema))
    body: TUpdateSupplierPaymentData,
  ): Promise<TCreateSupplierPaymentResponse> {
    return this.payments.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.payments.post(id);
  }

  /** Allocating an advance settles invoices — the same grant as posting. */
  @Patch(":id/allocate")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionExtraAction.POST,
  })
  allocate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(allocateSupplierPaymentSchema))
    body: TAllocateSupplierPaymentData,
  ): Promise<IMessageResponse> {
    return this.payments.allocate(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelSupplierPaymentSchema))
    body: TCancelSupplierPaymentData,
  ): Promise<IMessageResponse> {
    return this.payments.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.SUPPLIER_PAYMENTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.payments.remove(id);
  }
}
