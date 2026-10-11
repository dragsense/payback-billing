import type {
  IMessageResponse,
  IOpeningStock,
  IPaginatedResponse,
  TCancelOpeningStockData,
  TCreateOpeningStockData,
  TCreateOpeningStockResponse,
  TOpeningStockListQuery,
  TUpdateOpeningStockData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class OpeningStocksService extends BaseService<
  IOpeningStock,
  TCreateOpeningStockData,
  TUpdateOpeningStockData
> {
  constructor() {
    super("/opening-stocks");
  }

  list(query: Partial<TOpeningStockListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IOpeningStock>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IOpeningStock>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IOpeningStock>(undefined, `/${id}`);
  }

  create(body: TCreateOpeningStockData) {
    return this.post(body) as Promise<TCreateOpeningStockResponse>;
  }

  update(id: string, body: TUpdateOpeningStockData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateOpeningStockResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  cancel(id: string, body: TCancelOpeningStockData) {
    return this.patch<IMessageResponse, TCancelOpeningStockData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const openingStocksService = new OpeningStocksService();
