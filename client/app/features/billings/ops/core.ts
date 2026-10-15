import {
  EBackupType,
  EDataImportType,
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TBillingStatusChangeData,
  type TCreateClientReceiptData,
  type TCreateBillingData,
  type TDuplicateBillingData,
  type TSendBillingIntegrationData,
  type TUpdateBillingDocumentsData,
  type TUpdateBillingData,
  type TUpdateBillingLineItemsData,
  type TUpdateBillingNotesData,
  type TCreateBillingResponse,
} from "@payback-billing/contracts";
import { CircleCheck, Clock, Receipt, TriangleAlert } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { notify } from "~/components/layout-ui/toast";
import { backupOp } from "~/features/backups/ops/core";
import { dataImportOp } from "~/features/data-imports/ops/core";
import { productKeys } from "~/features/products/query-keys";
import { clientReceiptsService } from "~/features/client-receipts/api";
import { clientReceiptKeys } from "~/features/client-receipts/query-keys";
import { ClientReceiptFormModal } from "~/features/client-receipts/form/client-receipt-form-modal";
import { receivableKeys } from "~/features/receivables/query-keys";
import { pickDefined } from "~/lib/api";
import { billingsService } from "../api";
import { BillingFormModal } from "../form/billing-form-modal";
import {
  CancelBillingModal,
  FailBillingModal,
  RefundBillingModal,
} from "../form/billing-status-change-modal";
import { DuplicateBillingModal } from "../form/duplicate-billing-modal";
import { EditBillingNotesModal } from "../form/edit-billing-notes-modal";
import { EditBillingDocumentsModal } from "../form/edit-billing-documents-modal";
import { EditGeneralInfoModal } from "../form/edit-general-info-modal";
import { EditTaxAmountsModal } from "../form/edit-tax-amounts-modal";
import { EditLineItemsModal } from "../form/edit-line-items-modal";
import { EditInvoiceSettingsModal } from "../form/edit-invoice-settings-modal";
import { ImportBillingsModal } from "../form/import-billings-modal";
import { SendBillingIntegrationModal } from "../form/send-billing-integration-modal";
import { CreateBillingBackupModal } from "../form/create-billing-backup-modal";
import { BillingDetail } from "../view/billing-detail";
import { BillingsList } from "../list/billings-list";
import { billingKeys } from "../query-keys";

/**
 * Every op billings owns — list page and detail page alike. Pages pick what
 * they need (`index.ts` → `billingsPageOps`, `detail.ts`).
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBilling");
  refetchOp(ops, "getBillingHistory");
  invalidateQueriesKey(billingKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 30),
  /**
   * Set by detail pages that scope the list to one recipient. Billings
   * point at a company now, so the filter is on the company's owner —
   * which keeps one portal user's billings together even when they hold
   * several companies.
   */
  companyUserId:
    typeof params.recipientUserId === "string" && params.recipientUserId
      ? params.recipientUserId
      : undefined,
  /** Set by the company detail page — only that company's billings. */
  companyId:
    typeof params.companyId === "string" && params.companyId
      ? params.companyId
      : undefined,
  // The rest of the filter bar, passed through as the bar set them.
  ...pickDefined(params, [
    "type",
    "billingCurrency",
    "amountMin",
    "amountMax",
    "issueDate",
    "dueDate",
  ]),
  search: typeof params.search === "string" ? params.search : undefined,
  status:
    typeof params.status === "string" ? (params.status as never) : undefined,
  deleted: params.deleted === true || undefined,
});

export const billingsOpsCore = {
  /**
   * What a recipient (`userId`) owes — per-currency outstanding totals only.
   * Business / client detail pages pass the owner's user id; the rows behind
   * it come from `listBillings` with the same `recipientUserId`.
   */
  getOutstandingBillings: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: billingKeys.outstanding,
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return billingsService.outstanding(userId);
    },
    auto: false,
  },
  /**
   * `GET /billings/collected/user/:userId` — totals by currency, separate
   * from `listBillingsCollectedBy` (the row-level list) per this project's
   * loose-coupling convention: one op per independent read, not a bundled
   * field.
   */
  getBillingsCollected: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.collected({ userId: params.userId }),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return billingsService.collected(userId);
    },
    auto: false,
  },
  listBillings: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 30 },
    queryKey: billingKeys.list,
    invalidateKey: billingKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      billingsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        billingsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.billings", icon: Receipt },
        { key: "paid", label: "listStats.paid", icon: CircleCheck },
        { key: "pending", label: "listStats.pending", icon: Clock },
        { key: "overdue", label: "listStats.overdue", icon: TriangleAlert },
      ],
    },
    component: BillingsList,
    auto: false,
  },
  createBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      billingsService.create(body as TCreateBillingData),
    component: BillingFormModal,
    auto: true,
    onSuccess: (result: unknown, _v: unknown, ops: OpsBag) => {
      // The invoice was created, but something about it needs saying — a
      // line that sold more than was in stock, under the "warn" policy.
      for (const warning of (result as TCreateBillingResponse | null)
        ?.warnings ?? []) {
        notify.warning(warning);
      }
      invalidateQueriesKey(productKeys.all);
      refetchOp(ops, "listBillings");
      refetchOp(ops, "getOutstandingBillings");
      invalidateQueriesKey(billingKeys.lists());
    },
  },
  /** `POST /billings/import/excel` — multipart, so `mutate` takes `{ file, createClient }`. */
  importBillingsExcel: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) => {
      const {
        file,
        companyId,
        createClient,
        integrationType,
        integrationTypes,
      } = vars as {
        file: File;
        companyId?: string;
        createClient?: boolean;
        integrationType?: string;
        integrationTypes?: string[];
      };
      return billingsService.importExcel(file, {
        companyId,
        createClient,
        integrationType,
        integrationTypes,
      });
    },
    component: ImportBillingsModal,
    auto: true,
    onSuccess: () => invalidateQueriesKey(billingKeys.all),
  },
  /**
   * The general import: any sheet of invoices, its columns mapped in the
   * dialog. `importBillingsExcel` above stays the tax import — the FBR
   * template, read by position.
   */
  importBillingsGeneral: dataImportOp({
    type: EDataImportType.BILLINGS,
    resource: EResource.BILLINGS,
    invalidate: billingKeys.all,
  }),
  /**
   * The billings backup — the dialog picks the filters, `mutate` asks for the
   * file. Opened with `{ userId }` or `{ companyId }` to narrow it.
   */
  createBillingBackup: backupOp({
    type: EBackupType.BILLINGS,
    resource: EResource.BILLINGS,
    component: CreateBillingBackupModal,
  }),
  getBilling: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.detail(String(params.id ?? "")),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return billingsService.getOne(id);
    },
    component: BillingDetail,
    auto: false,
  },
  /** `GET /billings/:id/history` — independent of `getBilling`, own pagination. */
  getBillingHistory: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { billingId: "", page: 1, limit: 20 },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.history(String(params.billingId ?? ""), {
        page: params.page,
        limit: params.limit,
      }),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const billingId =
        typeof params.billingId === "string" ? params.billingId : "";
      if (!billingId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 20,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
      return billingsService.getHistory(billingId, {
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
      });
    },
    auto: false,
  },
  updateBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingData;
      return billingsService.update(id, body);
    },
    component: BillingFormModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /** Edit only the header fields: title, dates, currency, invoice ref, notes. */
  updateBillingGeneralInfo: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingData;
      return billingsService.update(id, body);
    },
    component: EditGeneralInfoModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /** Edit only tax rates and filing details (HS code, UoM, sale type, …). */
  updateBillingTaxAmounts: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingData;
      return billingsService.update(id, body);
    },
    component: EditTaxAmountsModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /** Replace the invoice's line items in full. */
  updateBillingLineItems: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingLineItemsData;
      return billingsService.updateLineItems(id, body);
    },
    component: EditLineItemsModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /** Edit only the per-invoice display toggles (invoice settings). */
  updateBillingInvoiceSettings: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingData;
      return billingsService.update(id, body);
    },
    component: EditInvoiceSettingsModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  updateBillingNotes: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingNotesData;
      return billingsService.updateNotes(id, body);
    },
    component: EditBillingNotesModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  updateBillingDocuments: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TUpdateBillingDocumentsData;
      return billingsService.updateDocuments(id, body);
    },
    component: EditBillingDocumentsModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /** A billing's Pay action creates the payment receipt before posting it. */
  createBillingReceipt: {
    kind: "mutation" as const,
    toast: { success: false },
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.PAY,
    },
    mutate: (body: unknown) =>
      clientReceiptsService.create(body as TCreateClientReceiptData),
    component: ClientReceiptFormModal,
    auto: true,
    onSuccess: () => invalidateQueriesKey(clientReceiptKeys.all),
  },
  postBillingReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      clientReceiptsService.postDocument((vars as { id: string }).id),
    auto: false,
    onSuccess: (_result: unknown, _vars: unknown, ops: OpsBag) => {
      refetchOp(ops, "getBilling");
      refetchOp(ops, "getBillingHistory");
      invalidateQueriesKey(billingKeys.all);
      invalidateQueriesKey(clientReceiptKeys.all);
      invalidateQueriesKey(receivableKeys.all);
    },
  },
  cancelBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.cancel(id, body);
    },
    component: CancelBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  refundBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.REFUND,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.refund(id, body);
    },
    component: RefundBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  markBillingFailed: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.markFailed(id, body);
    },
    component: FailBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /**
   * `PATCH /billings/:id/restore` — undoes a soft delete. Not surfaced in any
   * UI yet: `GET /billings` always filters `deletedAt IS NULL` and there is
   * no "show deleted" view to reach a deleted billing from, so this op has no
   * reachable trigger today. Wired here (rather than left undone) so the
   * moment a deleted-billings view exists, it's a one-line `useOp` away.
   */
  restoreBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.restore(id);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
  duplicateBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TDuplicateBillingData;
      return billingsService.duplicate(id, body);
    },
    /** Asks for the copy's title and invoice number first. */
    component: DuplicateBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /**
   * Tax authorities this billing may go to — the business's active plan ∩
   * its enabled integrations, each with its submission status. Data only;
   * `SendBillingIntegrationModal` renders it.
   */
  getBillingIntegrations: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { billingId: "" },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.integrations(String(params.billingId ?? "")),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const billingId =
        typeof params.billingId === "string" ? params.billingId : "";
      if (!billingId) return Promise.resolve([]);
      return billingsService.listIntegrations(billingId);
    },
    auto: false,
  },
  /** `POST /billings/:id/send-integration` — send to the chosen tax authority. */
  sendBillingIntegration: {
    kind: "mutation" as const,
    // The send modal reports the outcome itself — a celebration when the
    // authority accepts the invoice, its message otherwise.
    toast: { success: false },
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.SEND_TAX_AUTHORITY,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TSendBillingIntegrationData;
      return billingsService.sendIntegration(id, body);
    },
    component: SendBillingIntegrationModal,
    auto: true,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getBillingIntegrations");
      refreshDetail(_r, _v, ops);
    },
  },
  sendBillingEmail: {
    kind: "mutation" as const,
    toast: { success: "billings.email.sent", error: "billings.email.failed" },
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.SEND_EMAIL,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.sendEmail(id);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
  deleteBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.remove(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, _ops: OpsBag) => {
      invalidateQueriesKey(billingKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
