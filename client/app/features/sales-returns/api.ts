import {
  EBillingType,
  type IBilling,
  type IBillingReturnableLine,
  type IMessageResponse,
  type IPaginatedResponse,
  type TApplyBillingCreditData,
  type TBillingListQuery,
  type TCreateBillingData,
  type TCreateBillingResponse,
  type TRefundClientReceiptData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * A sales return is a credit note — a billing — so this reads and writes the
 * billings, narrowed to what a return needs.
 */
class SalesReturnsService extends BaseService<IBilling> {
  constructor() {
    super("/billings");
  }

  /** The credit notes. */
  list(query: Partial<TBillingListQuery> = {}) {
    return this.get<IBilling>({
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      _relations: ["company"],
      ...query,
      type: EBillingType.CREDIT_NOTE,
    }) as Promise<IPaginatedResponse<IBilling>>;
  }

  /** A client's sales invoices — what a return can be raised against. */
  invoices(companyId: string, search?: string) {
    return this.get<IBilling>({
      page: 1,
      limit: 50,
      companyId,
      ...(search ? { search } : {}),
      type: EBillingType.SALE_INVOICE,
      sortBy: "issueDate",
      sortOrder: "DESC",
    }) as Promise<IPaginatedResponse<IBilling>>;
  }

  /** An invoice's lines, with what of each is left to return. */
  returnable(billingId: string) {
    return this.getAll<IBillingReturnableLine>(
      undefined,
      `/${billingId}/returnable`,
    );
  }

  create(body: TCreateBillingData) {
    return this.post(body as never) as Promise<TCreateBillingResponse>;
  }

  /** Set a credit note's credit against an unpaid invoice. */
  applyCredit(id: string, body: TApplyBillingCreditData) {
    return this.patch<IMessageResponse, TApplyBillingCreditData>(
      body,
      undefined,
      `/${id}/apply-credit`,
    );
  }

  /** Pay a credit note's credit back to the client in cash. */
  refundCredit(id: string, body: TRefundClientReceiptData) {
    return this.post(body as never, undefined, `/${id}/refund-credit`) as Promise<IMessageResponse>;
  }
}

export const salesReturnsService = new SalesReturnsService();
