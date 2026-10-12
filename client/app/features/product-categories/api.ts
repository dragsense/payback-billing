import type {
  IMessageResponse,
  IPaginatedResponse,
  IProductCategory,
  TCreateProductCategoryData,
  TProductCategoryListQuery,
  TSaveProductCategoryResponse,
  TUpdateProductCategoryData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ProductCategoriesService extends BaseService<
  IProductCategory,
  TCreateProductCategoryData,
  TUpdateProductCategoryData
> {
  constructor() {
    super("/product-categories");
  }

  list(query: Partial<TProductCategoryListQuery> = {}) {
    const { page = 1, limit = 10, ...rest } = query;
    return this.get<IProductCategory>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IProductCategory>>;
  }

  create(body: TCreateProductCategoryData) {
    return this.post(body) as Promise<TSaveProductCategoryResponse>;
  }

  update(id: string, body: TUpdateProductCategoryData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TSaveProductCategoryResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const productCategoriesService = new ProductCategoriesService();
