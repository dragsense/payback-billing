import type {
  IMessageResponse,
  IPaginatedResponse,
  IStockTransfer,
  TCancelStockTransferData,
  TCreateStockTransferData,
  TCreateStockTransferResponse,
  TStockTransferListQuery,
  TUpdateStockTransferData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StockTransfersService extends BaseService<
  IStockTransfer,
  TCreateStockTransferData,
  TUpdateStockTransferData
> {
  constructor() {
    super("/stock-transfers");
  }

  list(query: Partial<TStockTransferListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStockTransfer>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IStockTransfer>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IStockTransfer>(undefined, `/${id}`);
  }

  create(body: TCreateStockTransferData) {
    return this.post(body) as Promise<TCreateStockTransferResponse>;
  }

  update(id: string, body: TUpdateStockTransferData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateStockTransferResponse>;
  }

  /** Sends the goods out — and, unless `inTransit`, straight into the destination. */
  dispatch(id: string, inTransit: boolean) {
    return this.patch<IMessageResponse, { inTransit: boolean }>(
      { inTransit },
      undefined,
      `/${id}/dispatch`,
    );
  }

  receive(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/receive`);
  }

  cancel(id: string, body: TCancelStockTransferData) {
    return this.patch<IMessageResponse, TCancelStockTransferData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const stockTransfersService = new StockTransfersService();
