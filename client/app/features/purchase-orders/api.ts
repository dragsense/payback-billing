import type {
  IMessageResponse,
  IPaginatedResponse,
  IPendingPurchaseOrderItem,
  IPurchaseOrder,
  TCancelPurchaseOrderData,
  TCreatePurchaseOrderData,
  TCreatePurchaseOrderResponse,
  TPurchaseOrderListQuery,
  TUpdatePurchaseOrderData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class PurchaseOrdersService extends BaseService<
  IPurchaseOrder,
  TCreatePurchaseOrderData,
  TUpdatePurchaseOrderData
> {
  constructor() {
    super("/purchase-orders");
  }

  list(query: Partial<TPurchaseOrderListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IPurchaseOrder>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IPurchaseOrder>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IPurchaseOrder>(undefined, `/${id}`);
  }

  /** A supplier's ordered lines that have not been fully received yet. */
  pendingItems(supplierId: string) {
    return this.getAll<IPendingPurchaseOrderItem>(
      { supplierId },
      "/pending-items",
    );
  }

  create(body: TCreatePurchaseOrderData) {
    return this.post(body) as Promise<TCreatePurchaseOrderResponse>;
  }

  update(id: string, body: TUpdatePurchaseOrderData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreatePurchaseOrderResponse>;
  }

  approve(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/approve`);
  }

  closeOrder(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/close`);
  }

  cancel(id: string, body: TCancelPurchaseOrderData) {
    return this.patch<IMessageResponse, TCancelPurchaseOrderData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const purchaseOrdersService = new PurchaseOrdersService();
