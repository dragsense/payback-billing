import type {
  IMessageResponse,
  IPaginatedResponse,
  ISupplier,
  ISupplierProduct,
  TCreateSupplierData,
  TCreateSupplierProductData,
  TCreateSupplierResponse,
  TSupplierListQuery,
  TUpdateSupplierData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SuppliersService extends BaseService<
  ISupplier,
  TCreateSupplierData,
  TUpdateSupplierData
> {
  constructor() {
    super("/suppliers");
  }

  list(query: Partial<TSupplierListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ISupplier>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<ISupplier>>;
  }

  create(body: TCreateSupplierData) {
    return this.post(body) as Promise<TCreateSupplierResponse>;
  }

  update(id: string, body: TUpdateSupplierData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateSupplierResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }

  listProducts(supplierId: string) {
    return this.get<ISupplierProduct>(
      { page: 1, limit: 100 },
      `/${supplierId}/products`,
    ) as Promise<IPaginatedResponse<ISupplierProduct>>;
  }

  addProduct(supplierId: string, body: TCreateSupplierProductData) {
    return this.post<ISupplierProduct>(
      body as never,
      undefined,
      `/${supplierId}/products`,
    );
  }

  removeProduct(supplierId: string, linkId: string) {
    return this.delete<IMessageResponse>(
      undefined,
      `/${supplierId}/products/${linkId}`,
    );
  }
}

export const suppliersService = new SuppliersService();
