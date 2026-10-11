import type {
  IMessageResponse,
  IPaginatedResponse,
  IWarehouse,
  IWarehouseLocation,
  TCreateWarehouseData,
  TCreateWarehouseLocationData,
  TCreateWarehouseResponse,
  TUpdateWarehouseData,
  TWarehouseListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class WarehousesService extends BaseService<
  IWarehouse,
  TCreateWarehouseData,
  TUpdateWarehouseData
> {
  constructor() {
    super("/warehouses");
  }

  list(query: Partial<TWarehouseListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IWarehouse>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IWarehouse>>;
  }

  create(body: TCreateWarehouseData) {
    return this.post(body) as Promise<TCreateWarehouseResponse>;
  }

  update(id: string, body: TUpdateWarehouseData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateWarehouseResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }

  createLocation(warehouseId: string, body: TCreateWarehouseLocationData) {
    return this.post<IWarehouseLocation>(
      body as never,
      undefined,
      `/${warehouseId}/locations`,
    );
  }

  removeLocation(warehouseId: string, locationId: string) {
    return this.delete<IMessageResponse>(
      undefined,
      `/${warehouseId}/locations/${locationId}`,
    );
  }
}

export const warehousesService = new WarehousesService();
