import type {
  IMessageResponse,
  IPaginatedResponse,
  IProduct,
  TAdjustProductStockData,
  TCreateProductData,
  TCreateProductResponse,
  TProductListQuery,
  TUpdateProductData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ProductsService extends BaseService<
  IProduct,
  TCreateProductData,
  TUpdateProductData
> {
  constructor() {
    super("/products");
  }

  list(query: Partial<TProductListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IProduct>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IProduct>>;
  }

  getOne(id: string) {
    return this.getSingle<IProduct>(undefined, `/${id}`);
  }

  create(body: TCreateProductData) {
    return this.post(body) as Promise<TCreateProductResponse>;
  }

  update(id: string, body: TUpdateProductData) {
    return this.patch(body, undefined, `/${id}`) as Promise<TCreateProductResponse>;
  }

  adjustStock(id: string, body: TAdjustProductStockData) {
    return this.patch(
      body,
      undefined,
      `/${id}/adjust-stock`,
    ) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

export const productsService = new ProductsService();
