import type {
  IBilling,
  IBillingBackup,
  IBillingCollectedSummary,
  IBillingHistory,
  IBillingImportResult,
  IBillingIntegrationOption,
  IBillingOutstandingSummary,
  IInvoiceNumberPreview,
  IMessageResponse,
  IPaginatedResponse,
  TBillingBackupListQuery,
  TBillingCollectedQuery,
  TBillingHistoryListQuery,
  TBillingListQuery,
  TBillingStatusChangeData,
  TCreateBillingBackupData,
  TCreateBillingData,
  TCreateBillingResponse,
  TDuplicateBillingData,
  TPayBillingData,
  TSendBillingIntegrationData,
  TSendBillingIntegrationResponse,
  TUpdateBillingData,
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

  create(body: TCreateBillingData) {
    return this.post(body) as Promise<TCreateBillingResponse>;
  }

  update(id: string, body: TUpdateBillingData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  updateNotes(id: string, body: TUpdateBillingNotesData) {
    return this.patch(body, undefined, `/${id}/notes`) as Promise<IMessageResponse>;
  }

  pay(id: string, body: TPayBillingData) {
    return this.patch(body, undefined, `/${id}/pay`) as Promise<IMessageResponse>;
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
      /** File each imported row with its own buyer's tax authority. */
      sendToTaxAuthority?: boolean;
      /** File every imported row with this tax authority. */
      sendToIntegration?: string | null;
    },
  ) {
    const form = new FormData();
    form.append("file", file);
    if (body.recipientUserId) form.append("recipientUserId", body.recipientUserId);
    if (body.companyId) form.append("companyId", body.companyId);
    if (body.integrationType) form.append("integrationType", body.integrationType);
    if (body.sendToIntegration)
      form.append("sendToIntegration", body.sendToIntegration);
    form.append("createClient", String(Boolean(body.createClient)));
    form.append(
      "sendToTaxAuthority",
      String(Boolean(body.sendToTaxAuthority)),
    );
    return apiRequest<IBillingImportResult>("/billings/import/excel", {
      method: "POST",
      data: form,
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
  backup: (id: string) => `${API_BASE_URL}/billings-backups/${id}/download`,
};

export type IBillingBackupPreview = {
  count: number;
  totals: { currency: string; count: number; amount: number }[];
};

class BillingBackupsService extends BaseService<IBillingBackup> {
  constructor() {
    super("/billings-backups");
  }

  list(query: Partial<TBillingBackupListQuery> = {}) {
    return this.get<IBillingBackup>({
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      ...query,
    }) as Promise<IPaginatedResponse<IBillingBackup>>;
  }

  listForUser(userId: string, query: Partial<TBillingBackupListQuery> = {}) {
    return this.get<IBillingBackup>(
      { page: query.page ?? 1, limit: query.limit ?? 10, ...query },
      `/user/${userId}`,
    ) as Promise<IPaginatedResponse<IBillingBackup>>;
  }

  create(body: TCreateBillingBackupData) {
    return this.post(body) as Promise<IMessageResponse & { id: string }>;
  }

  /** How many billings (and per-currency totals) these filters would back up. */
  preview(body: TCreateBillingBackupData) {
    return this.post(body, undefined, "/preview") as Promise<IBillingBackupPreview>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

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
export const billingBackupsService = new BillingBackupsService();
