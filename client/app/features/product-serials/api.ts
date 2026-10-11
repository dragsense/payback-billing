import type {
  IPaginatedResponse,
  IProductSerial,
  TProductSerialListQuery,
  TUpdateProductSerialData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * Serial-numbered units. They come and go through documents — here they are
 * read, and marked damaged or back in stock.
 */
class ProductSerialsService extends BaseService<IProductSerial> {
  constructor() {
    super("/product-serials");
  }

  list(query: Partial<TProductSerialListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IProductSerial>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IProductSerial>>;
  }

  update(id: string, body: TUpdateProductSerialData) {
    return this.patch<IProductSerial, TUpdateProductSerialData>(
      body,
      undefined,
      `/${id}`,
    );
  }
}

export const productSerialsService = new ProductSerialsService();
