import type {
  IMessageResponse,
  IPaginatedResponse,
  IStockAdjustment,
  TCancelStockAdjustmentData,
  TCreateStockAdjustmentData,
  TCreateStockAdjustmentResponse,
  TPostStockAdjustmentResponse,
  TStockAdjustmentListQuery,
  TUpdateStockAdjustmentData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StockAdjustmentsService extends BaseService<
  IStockAdjustment,
  TCreateStockAdjustmentData,
  TUpdateStockAdjustmentData
> {
  constructor() {
    super("/stock-adjustments");
  }

  list(query: Partial<TStockAdjustmentListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStockAdjustment>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IStockAdjustment>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IStockAdjustment>(undefined, `/${id}`);
  }

  create(body: TCreateStockAdjustmentData) {
    return this.post(body) as Promise<TCreateStockAdjustmentResponse>;
  }

  update(id: string, body: TUpdateStockAdjustmentData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateStockAdjustmentResponse>;
  }

  /** Posts it — or, above the approval limit, only sends it for approval. */
  postDocument(id: string) {
    return this.patch<TPostStockAdjustmentResponse>(
      {},
      undefined,
      `/${id}/post`,
    );
  }

  approve(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/approve`);
  }

  cancel(id: string, body: TCancelStockAdjustmentData) {
    return this.patch<IMessageResponse, TCancelStockAdjustmentData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const stockAdjustmentsService = new StockAdjustmentsService();
