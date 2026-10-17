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
  EResource,
  ESubscriptionFeatures,
  createSupplierProductSchema,
  createSupplierSchema,
  supplierListQuerySchema,
  supplierProductListQuerySchema,
  updateSupplierProductSchema,
  updateSupplierSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type ISupplier,
  type ISupplierProduct,
  type TCreateSupplierData,
  type TCreateSupplierProductData,
  type TCreateSupplierResponse,
  type TSupplierListQuery,
  type TSupplierProductListQuery,
  type TUpdateSupplierData,
  type TUpdateSupplierProductData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { SuppliersService } from "./suppliers.service";

@ApiTags("Suppliers")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("suppliers")
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(supplierListQuerySchema))
    query: TSupplierListQuery,
  ): Promise<IPaginatedResponse<ISupplier>> {
    return this.suppliers.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(supplierListQuerySchema))
    query: TSupplierListQuery,
  ): Promise<IListStats> {
    return this.suppliers.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ISupplier> {
    return this.suppliers.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createSupplierSchema))
    body: TCreateSupplierData,
  ): Promise<TCreateSupplierResponse> {
    return this.suppliers.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSupplierSchema))
    body: TUpdateSupplierData,
  ): Promise<TCreateSupplierResponse> {
    return this.suppliers.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.suppliers.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.suppliers.restore(id);
  }

  // The products a supplier sells are part of its record: linking one is
  // editing the supplier.

  @Get(":id/products")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.READ,
  })
  listProducts(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(supplierProductListQuerySchema))
    query: TSupplierProductListQuery,
  ): Promise<IPaginatedResponse<ISupplierProduct>> {
    return this.suppliers.listProducts(id, query);
  }

  @Post(":id/products")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.UPDATE,
  })
  addProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createSupplierProductSchema))
    body: TCreateSupplierProductData,
  ): Promise<ISupplierProduct> {
    return this.suppliers.addProduct(id, body);
  }

  @Patch(":id/products/:linkId")
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.UPDATE,
  })
  updateProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("linkId", ParseUUIDPipe) linkId: string,
    @Body(new ZodValidationPipe(updateSupplierProductSchema))
    body: TUpdateSupplierProductData,
  ): Promise<ISupplierProduct> {
    return this.suppliers.updateProduct(id, linkId, body);
  }

  @Delete(":id/products/:linkId")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.SUPPLIERS,
    action: EPermissionAction.UPDATE,
  })
  removeProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("linkId", ParseUUIDPipe) linkId: string,
  ): Promise<IMessageResponse> {
    return this.suppliers.removeProduct(id, linkId);
  }
}
