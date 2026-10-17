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
  createProductCategorySchema,
  productCategoryListQuerySchema,
  updateProductCategorySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IProductCategory,
  type TCreateProductCategoryData,
  type TProductCategoryListQuery,
  type TSaveProductCategoryResponse,
  type TUpdateProductCategoryData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ProductCategoriesService } from "./product-categories.service";

/**
 * Categories are part of the product catalogue, so they are guarded by the
 * products permission: whoever may read, add, change or delete products may
 * do the same to their categories.
 */
@ApiTags("Product categories")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("product-categories")
export class ProductCategoriesController {
  constructor(private readonly categories: ProductCategoriesService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(productCategoryListQuerySchema))
    query: TProductCategoryListQuery,
  ): Promise<IPaginatedResponse<IProductCategory>> {
    return this.categories.list(query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createProductCategorySchema))
    body: TCreateProductCategoryData,
  ): Promise<TSaveProductCategoryResponse> {
    return this.categories.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProductCategorySchema))
    body: TUpdateProductCategoryData,
  ): Promise<TSaveProductCategoryResponse> {
    return this.categories.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.PRODUCTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.categories.remove(id);
  }
}
