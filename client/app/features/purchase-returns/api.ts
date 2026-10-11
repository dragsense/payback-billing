import type {
  IMessageResponse,
  IPaginatedResponse,
  IPurchaseReturn,
  TCancelPurchaseReturnData,
  TCreatePurchaseReturnData,
  TCreatePurchaseReturnResponse,
  TPurchaseReturnListQuery,
  TUpdatePurchaseReturnData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class PurchaseReturnsService extends BaseService<
  IPurchaseReturn,
  TCreatePurchaseReturnData,
  TUpdatePurchaseReturnData
> {
  constructor() {
    super("/purchase-returns");
  }

  list(query: Partial<TPurchaseReturnListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IPurchaseReturn>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IPurchaseReturn>>;
  }

  /** With its items, their products and the invoice it names. */
  getOne(id: string) {
    return this.getSingle<IPurchaseReturn>(undefined, `/${id}`);
  }

  create(body: TCreatePurchaseReturnData) {
    return this.post(body) as Promise<TCreatePurchaseReturnResponse>;
  }

  update(id: string, body: TUpdatePurchaseReturnData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreatePurchaseReturnResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  /** Sets the return's held credit against an unpaid invoice. */
  applyCredit(id: string, purchaseId: string) {
    return this.patch<IMessageResponse, { purchaseId: string }>(
      { purchaseId },
      undefined,
      `/${id}/apply-credit`,
    );
  }

  cancel(id: string, body: TCancelPurchaseReturnData) {
    return this.patch<IMessageResponse, TCancelPurchaseReturnData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const purchaseReturnsService = new PurchaseReturnsService();
