import type {
  IMessageResponse,
  IPaginatedResponse,
  ISupplierPayment,
  TAllocateSupplierPaymentData,
  TCancelSupplierPaymentData,
  TCreateSupplierPaymentData,
  TCreateSupplierPaymentResponse,
  TSupplierPaymentListQuery,
  TUpdateSupplierPaymentData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SupplierPaymentsService extends BaseService<
  ISupplierPayment,
  TCreateSupplierPaymentData,
  TUpdateSupplierPaymentData
> {
  constructor() {
    super("/supplier-payments");
  }

  list(query: Partial<TSupplierPaymentListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ISupplierPayment>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<ISupplierPayment>>;
  }

  /** With its allocations and the invoices they settle. */
  getOne(id: string) {
    return this.getSingle<ISupplierPayment>(undefined, `/${id}`);
  }

  create(body: TCreateSupplierPaymentData) {
    return this.post(body) as Promise<TCreateSupplierPaymentResponse>;
  }

  update(id: string, body: TUpdateSupplierPaymentData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateSupplierPaymentResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  /** Set more of a posted payment's advance against invoices. */
  allocate(id: string, body: TAllocateSupplierPaymentData) {
    return this.patch<IMessageResponse, TAllocateSupplierPaymentData>(
      body,
      undefined,
      `/${id}/allocate`,
    );
  }

  cancel(id: string, body: TCancelSupplierPaymentData) {
    return this.patch<IMessageResponse, TCancelSupplierPaymentData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const supplierPaymentsService = new SupplierPaymentsService();
