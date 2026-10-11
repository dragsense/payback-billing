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
  createWarehouseLocationSchema,
  createWarehouseSchema,
  updateWarehouseLocationSchema,
  updateWarehouseSchema,
  warehouseListQuerySchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IWarehouse,
  type IWarehouseLocation,
  type TCreateWarehouseData,
  type TCreateWarehouseLocationData,
  type TCreateWarehouseResponse,
  type TUpdateWarehouseData,
  type TUpdateWarehouseLocationData,
  type TWarehouseListQuery,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { WarehousesService } from "./warehouses.service";

@ApiTags("Warehouses")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("warehouses")
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(warehouseListQuerySchema))
    query: TWarehouseListQuery,
  ): Promise<IPaginatedResponse<IWarehouse>> {
    return this.warehouses.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(warehouseListQuerySchema))
    query: TWarehouseListQuery,
  ): Promise<IListStats> {
    return this.warehouses.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IWarehouse> {
    return this.warehouses.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createWarehouseSchema))
    body: TCreateWarehouseData,
  ): Promise<TCreateWarehouseResponse> {
    return this.warehouses.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateWarehouseSchema))
    body: TUpdateWarehouseData,
  ): Promise<TCreateWarehouseResponse> {
    return this.warehouses.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.warehouses.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.warehouses.restore(id);
  }

  // Racks are part of their warehouse: changing them is editing the warehouse.

  @Post(":id/locations")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.UPDATE,
  })
  createLocation(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createWarehouseLocationSchema))
    body: TCreateWarehouseLocationData,
  ): Promise<IWarehouseLocation> {
    return this.warehouses.createLocation(id, body);
  }

  @Patch(":id/locations/:locationId")
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.UPDATE,
  })
  updateLocation(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("locationId", ParseUUIDPipe) locationId: string,
    @Body(new ZodValidationPipe(updateWarehouseLocationSchema))
    body: TUpdateWarehouseLocationData,
  ): Promise<IWarehouseLocation> {
    return this.warehouses.updateLocation(id, locationId, body);
  }

  @Delete(":id/locations/:locationId")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.WAREHOUSES,
    action: EPermissionAction.UPDATE,
  })
  removeLocation(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("locationId", ParseUUIDPipe) locationId: string,
  ): Promise<IMessageResponse> {
    return this.warehouses.removeLocation(id, locationId);
  }
}
