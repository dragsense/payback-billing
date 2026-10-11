import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  productSerialListQuerySchema,
  updateProductSerialSchema,
  type IListStats,
  type IPaginatedResponse,
  type IProductSerial,
  type TProductSerialListQuery,
  type TUpdateProductSerialData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ProductSerialsService } from "./product-serials.service";

@ApiTags("Product serials")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("product-serials")
export class ProductSerialsController {
  constructor(private readonly serials: ProductSerialsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.PRODUCT_SERIALS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(productSerialListQuerySchema))
    query: TProductSerialListQuery,
  ): Promise<IPaginatedResponse<IProductSerial>> {
    return this.serials.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.PRODUCT_SERIALS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(productSerialListQuerySchema))
    query: TProductSerialListQuery,
  ): Promise<IListStats> {
    return this.serials.stats(query);
  }

  /** Marks a unit damaged, or back in stock. */
  @Patch(":id")
  @RequirePermissions({
    resource: EResource.PRODUCT_SERIALS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProductSerialSchema))
    body: TUpdateProductSerialData,
  ): Promise<IProductSerial> {
    return this.serials.update(id, body);
  }
}
