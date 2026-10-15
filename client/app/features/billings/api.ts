import type {
  IBilling,
  IBillingCollectedSummary,
  IBillingHistory,
  IBillingIntegrationOption,
  IBillingOutstandingSummary,
  IInvoiceNumberPreview,
  IMessageResponse,
  IPaginatedResponse,
  TBillingCollectedQuery,
  TBillingHistoryListQuery,
  TBillingListQuery,
  TBillingStatusChangeData,
  TCreateBillingData,
  TCreateBillingResponse,
  TDuplicateBillingData,
  TSendBillingIntegrationData,
  TSendBillingIntegrationResponse,
  TUpdateBillingDocumentsData,
  TUpdateBillingData,
  TUpdateBillingLineItemsData,
  TUpdateBillingNotesData,
} from "@payback-billing/contracts";
import { API_BASE_URL, apiRequest, BaseService } from "~/lib/api";

/**
 * `GET /billings/:id` — row + line items + computed totals + recipientUser.
 * `notes` isn't on `billingSchema`/`IBilling` (contract gap — the entity
 * column exists and the raw response includes it, `updateBillingNotesSchema`
 * writes it) so it's added here rather than widening the shared contract.
 */
export type IBillingWithDetails = IBilling & { notes?: string | null };

class BillingsService extends BaseService<IBilling> {
  constructor() {
    super("/billings");
  }

  list(query: Partial<TBillingListQuery> = {}) {
    return this.get<IBilling>({
      page: query.page ?? 1,
      limit: query.limit ?? 30,
      // The recipient company (and its owner), shown on every row.
      _relations: ["company", "company.user"],
      ...query,
    }) as Promise<IPaginatedResponse<IBilling>>;
  }

  getOne(id: string) {
    return this.getSingle<IBillingWithDetails>(undefined, `/${id}`);
  }

  /** The days a client is given to pay; zero where credit control is off. */
  paymentTerms(companyId: string) {
    return this.getSingle<{ paymentTermsDays: number }>(
      { companyId },
      "/payment-terms",
    );
  }

  create(body: TCreateBillingData) {
    return this.post(body) as Promise<TCreateBillingResponse>;
  }

  update(id: string, body: TUpdateBillingData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  updateLineItems(id: string, body: TUpdateBillingLineItemsData) {
    return this.patch(body, undefined, `/${id}/line-items`) as Promise<IMessageResponse>;
  }

  updateNotes(id: string, body: TUpdateBillingNotesData) {
    return this.patch(body, undefined, `/${id}/notes`) as Promise<IMessageResponse>;
  }

  updateDocuments(id: string, body: TUpdateBillingDocumentsData) {
    return this.patch(body, undefined, `/${id}/documents`) as Promise<IMessageResponse>;
  }

  duplicate(id: string, body: TDuplicateBillingData) {
    return this.post(body, undefined, `/${id}/duplicate`) as Promise<TCreateBillingResponse>;
  }

  /** Tax authorities a new billing can be filed with. */
  listEnabledIntegrations() {
    return this.getSingle<IBillingIntegrationOption[]>(
      undefined,
      "/integrations",
    );
  }

  /** Tax authorities this billing may be sent to, with their status. */
  listIntegrations(id: string) {
    return this.getSingle<IBillingIntegrationOption[]>(
      undefined,
      `/${id}/integrations`,
    );
  }

  sendIntegration(id: string, body: TSendBillingIntegrationData) {
    return this.post<TSendBillingIntegrationResponse>(
      body,
      undefined,
      `/${id}/send-integration`,
    );
  }

  sendEmail(id: string) {
    return this.post({}, undefined, `/${id}/send-email`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  getHistory(id: string, query: Partial<TBillingHistoryListQuery> = {}) {
    return this.get<IBillingHistory>(
      { page: query.page ?? 1, limit: query.limit ?? 20, ...query },
      `/${id}/history`,
    ) as Promise<IPaginatedResponse<IBillingHistory>>;
  }

  previewInvoiceNumber() {
    return this.getSingle<IInvoiceNumberPreview>(
      undefined,
      "/preview-invoice-number",
    );
  }

  cancel(id: string, body: TBillingStatusChangeData) {
    return this.patch(body, undefined, `/${id}/cancel`) as Promise<IMessageResponse>;
  }

  refund(id: string, body: TBillingStatusChangeData) {
    return this.patch(body, undefined, `/${id}/refund`) as Promise<IMessageResponse>;
  }

  markFailed(id: string, body: TBillingStatusChangeData) {
    return this.patch(body, undefined, `/${id}/fail`) as Promise<IMessageResponse>;
  }

  restore(id: string) {
    return this.patch({}, undefined, `/${id}/restore`) as Promise<IMessageResponse>;
  }

  /** `userId` omitted → the caller's own outstanding summary. */
  outstanding(userId?: string) {
    return this.getSingle<IBillingOutstandingSummary>(
      undefined,
      userId ? `/user/${userId}/outstanding` : "/me/outstanding",
    );
  }

  /** `userId` omitted → what the caller collected. */
  collected(userId?: string, query: TBillingCollectedQuery = {}) {
    return this.getSingle<IBillingCollectedSummary>(
      query,
      userId ? `/collected/user/${userId}` : "/collected/me",
    );
  }

  importExcel(
    file: File,
    body: {
      recipientUserId?: string;
      /** Pin every row to this company — rows whose NTN doesn't match fail. */
      companyId?: string;
      createClient?: boolean;
      /** Company profile the sheet's NTNs match; omitted = the default one. */
      integrationType?: string;
      /** File every imported row with these tax authorities. */
      integrationTypes?: string[];
    },
  ) {
    const form = new FormData();
    form.append("file", file);
    if (body.recipientUserId) form.append("recipientUserId", body.recipientUserId);
    if (body.companyId) form.append("companyId", body.companyId);
    if (body.integrationType) form.append("integrationType", body.integrationType);
    if (body.integrationTypes?.length)
      form.append("integrationTypes", body.integrationTypes.join(","));
    form.append("createClient", String(Boolean(body.createClient)));
    return apiRequest<IMessageResponse>("/billings/import/excel", {
      method: "POST",
      data: form,
      // A sheet of a few megabytes outlasts the default request timeout.
      timeout: 120_000,
    });
  }
}

/**
 * Downloads go through plain links rather than XHR — the API is
 * cookie-authenticated, so the browser sends credentials on a normal
 * navigation and these endpoints skip response encryption.
 */
export const billingDownloadUrls = {
  invoice: (id: string) => `${API_BASE_URL}/billings/${id}/invoice`,
  importTemplate: () => `${API_BASE_URL}/billings/import/template`,
  receivableAging: (userId: string) =>
    `${API_BASE_URL}/billings/user/${userId}/export/receivable-aging`,
};

/** One live exchange rate, as the server's `/exchange-rates/convert` returns it. */
export type TExchangeRate = {
  from: string;
  to: string;
  rate: number;
  amount: number;
  converted: number;
  updatedAt: string;
};

/** Live rates come through the server, which caches them — never straight from the browser. */
class ExchangeRatesService extends BaseService<TExchangeRate> {
  constructor() {
    super("/exchange-rates");
  }

  rate(from: string, to: string) {
    return this.getSingle<TExchangeRate>({ from, to }, "/convert");
  }
}

export const exchangeRatesService = new ExchangeRatesService();

export const billingsService = new BillingsService();
