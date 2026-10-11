import type {
  IInputTaxRecord,
  IMessageResponse,
  IOutstandingPurchase,
  IPaginatedResponse,
  IPurchase,
  TInputTaxRecordListQuery,
  TUpdateInputTaxRecordData,
  TCancelPurchaseData,
  TCreatePurchaseData,
  TCreatePurchaseResponse,
  TPostPurchaseResponse,
  TPurchaseListQuery,
  TUpdatePurchaseData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class PurchasesService extends BaseService<
  IPurchase,
  TCreatePurchaseData,
  TUpdatePurchaseData
> {
  constructor() {
    super("/purchases");
  }

  list(query: Partial<TPurchaseListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IPurchase>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IPurchase>>;
  }

  /** With its items and their products. */
  getOne(id: string) {
    return this.getSingle<IPurchase>(undefined, `/${id}`);
  }

  create(body: TCreatePurchaseData) {
    return this.post(body) as Promise<TCreatePurchaseResponse>;
  }

  update(id: string, body: TUpdatePurchaseData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreatePurchaseResponse>;
  }

  /** May come back with `warnings` — where the invoice disagrees with the receipt. */
  postDocument(id: string) {
    return this.patch<TPostPurchaseResponse>({}, undefined, `/${id}/post`);
  }

  cancel(id: string, body: TCancelPurchaseData) {
    return this.patch<IMessageResponse, TCancelPurchaseData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  /** A supplier's posted invoices that are not fully paid, oldest first. */
  outstanding(supplierId: string, currency?: string) {
    return this.getAll<IOutstandingPurchase>(
      { supplierId, ...(currency ? { currency } : {}) },
      "/outstanding",
    );
  }
}

/** The input tax register — written by posting invoices, marked here. */
class InputTaxRecordsService extends BaseService<IInputTaxRecord> {
  constructor() {
    super("/input-tax-records");
  }

  list(query: Partial<TInputTaxRecordListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IInputTaxRecord>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IInputTaxRecord>>;
  }

  update(id: string, body: TUpdateInputTaxRecordData) {
    return this.patch<IInputTaxRecord, TUpdateInputTaxRecordData>(
      body,
      undefined,
      `/${id}`,
    );
  }
}

export const inputTaxRecordsService = new InputTaxRecordsService();

export const purchasesService = new PurchasesService();
