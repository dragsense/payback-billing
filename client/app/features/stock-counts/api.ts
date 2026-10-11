import type {
  IMessageResponse,
  IPaginatedResponse,
  IStockCount,
  TAddStockCountItemData,
  TCancelStockCountData,
  TCreateStockCountData,
  TCreateStockCountResponse,
  TPostStockCountResponse,
  TStockCountListQuery,
  TUpdateStockCountData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StockCountsService extends BaseService<
  IStockCount,
  TCreateStockCountData,
  TUpdateStockCountData
> {
  constructor() {
    super("/stock-counts");
  }

  list(query: Partial<TStockCountListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStockCount>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IStockCount>>;
  }

  /** With every line: its product, rack and batch. */
  getOne(id: string) {
    return this.getSingle<IStockCount>(undefined, `/${id}`);
  }

  /** Starts a count — the server snapshots the warehouse's stock into lines. */
  create(body: TCreateStockCountData) {
    return this.post(body) as Promise<TCreateStockCountResponse>;
  }

  /** Records what was counted. */
  update(id: string, body: TUpdateStockCountData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateStockCountResponse>;
  }

  /** A product found on the shelf that the system held none of. */
  addItem(id: string, body: TAddStockCountItemData) {
    return this.post<IMessageResponse>(
      // A sub-path with its own body, not the entity's create shape.
      body as never,
      undefined,
      `/${id}/items`,
    );
  }

  postDocument(id: string) {
    return this.patch<TPostStockCountResponse>({}, undefined, `/${id}/post`);
  }

  cancel(id: string, body: TCancelStockCountData) {
    return this.patch<IMessageResponse, TCancelStockCountData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const stockCountsService = new StockCountsService();
