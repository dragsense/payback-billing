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
  adjustProductStockSchema,
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
  type IListStats,
  type IPaginatedResponse,
  type TQuery,
  type IProduct,
  type TAdjustProductStockData,
  type TCreateProductData,
  type TCreateProductResponse,
  type TProductListQuery,
  type TUpdateProductData,
  type IMessageResponse,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ProductsService } from "./products.service";

@ApiTags("Products")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(productListQuerySchema))
    query: TProductListQuery,
  ): Promise<IPaginatedResponse<IProduct>> {
    return this.products.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(productListQuerySchema))
    query: TProductListQuery,
  ): Promise<IListStats> {
    return this.products.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string, query: TQuery): Promise<IProduct> {
    return this.products.get(id, query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createProductSchema))
    body: TCreateProductData,
  ): Promise<TCreateProductResponse> {
    return this.products.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProductSchema))
    body: TUpdateProductData,
  ): Promise<TCreateProductResponse> {
    return this.products.update(id, body);
  }

  @Patch(":id/adjust-stock")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionExtraAction.ADJUST_STOCK,
  })
  adjustStock(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(adjustProductStockSchema))
    body: TAdjustProductStockData,
  ) {
    return this.products.adjustStock(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.products.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.products.restore(id);
  }
}
