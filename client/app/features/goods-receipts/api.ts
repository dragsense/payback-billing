import type {
  IGoodsReceipt,
  IMessageResponse,
  IPaginatedResponse,
  IPendingGoodsReceiptItem,
  TCancelGoodsReceiptData,
  TCreateGoodsReceiptData,
  TCreateGoodsReceiptResponse,
  TGoodsReceiptListQuery,
  TUpdateGoodsReceiptData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class GoodsReceiptsService extends BaseService<
  IGoodsReceipt,
  TCreateGoodsReceiptData,
  TUpdateGoodsReceiptData
> {
  constructor() {
    super("/goods-receipts");
  }

  list(query: Partial<TGoodsReceiptListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IGoodsReceipt>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IGoodsReceipt>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IGoodsReceipt>(undefined, `/${id}`);
  }

  /** A supplier's received lines that no invoice has fully covered yet. */
  pendingItems(supplierId: string) {
    return this.getAll<IPendingGoodsReceiptItem>(
      { supplierId },
      "/pending-items",
    );
  }

  create(body: TCreateGoodsReceiptData) {
    return this.post(body) as Promise<TCreateGoodsReceiptResponse>;
  }

  update(id: string, body: TUpdateGoodsReceiptData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateGoodsReceiptResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  cancel(id: string, body: TCancelGoodsReceiptData) {
    return this.patch<IMessageResponse, TCancelGoodsReceiptData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const goodsReceiptsService = new GoodsReceiptsService();
