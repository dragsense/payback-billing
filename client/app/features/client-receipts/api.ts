import type {
  IClientReceipt,
  IMessageResponse,
  IPaginatedResponse,
  TAllocateClientReceiptData,
  TCancelClientReceiptData,
  TClientReceiptListQuery,
  TCreateClientReceiptData,
  TCreateClientReceiptResponse,
  TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientReceiptsService extends BaseService<
  IClientReceipt,
  TCreateClientReceiptData,
  TUpdateClientReceiptData
> {
  constructor() {
    super("/client-receipts");
  }

  list(query: Partial<TClientReceiptListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IClientReceipt>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClientReceipt>>;
  }

  /** With its allocations and the invoices they settle. */
  getOne(id: string) {
    return this.getSingle<IClientReceipt>(undefined, `/${id}`);
  }

  create(body: TCreateClientReceiptData) {
    return this.post(body) as Promise<TCreateClientReceiptResponse>;
  }

  update(id: string, body: TUpdateClientReceiptData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateClientReceiptResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  /** Set more of a posted receipt's advance against invoices. */
  allocate(id: string, body: TAllocateClientReceiptData) {
    return this.patch<IMessageResponse, TAllocateClientReceiptData>(
      body,
      undefined,
      `/${id}/allocate`,
    );
  }

  cancel(id: string, body: TCancelClientReceiptData) {
    return this.patch<IMessageResponse, TCancelClientReceiptData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  /** Email the printable document to the party it names. */
  sendEmail(id: string) {
    return this.post<IMessageResponse>({} as never, undefined, `/${id}/send-email`);
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const clientReceiptsService = new ClientReceiptsService();
