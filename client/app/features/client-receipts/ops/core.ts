import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TAllocateClientReceiptData,
  type TCancelClientReceiptData,
  type TCreateClientReceiptData,
  type TRefundClientReceiptData,
  type TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { Ban, CircleCheck, FilePen, Wallet } from "lucide-react";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { receivableKeys } from "~/features/receivables/query-keys";
import { clientReceiptsService } from "../api";
import { clientReceiptKeys } from "../query-keys";
import { AllocateReceiptModal } from "../form/allocate-receipt-modal";
import { CancelClientReceiptModal } from "../form/cancel-client-receipt-modal";
import { ClientReceiptFormModal } from "../form/client-receipt-form-modal";
import { RefundAdvanceModal } from "../form/refund-advance-modal";
import { ClientReceiptList } from "../list/client-receipt-list";
import { ClientReceiptView } from "../view/client-receipt-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listClientReceipts");
  invalidateQueriesKey(clientReceiptKeys.all);
};

/**
 * Posting, allocating and cancelling change what is owed: the invoices' paid
 * amounts, and so the ledger and the aging.
 */
const onSettled = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(["billings"]);
  invalidateQueriesKey(receivableKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, [
    "status",
    "companyId",
    "method",
    "collectedByUserId",
  ]),
  receiptDate: params.receiptDate as never,
});

export const clientReceiptOpsCore = {
  listClientReceipts: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: clientReceiptKeys.list,
    invalidateKey: clientReceiptKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      clientReceiptsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        clientReceiptsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.clientReceipts", icon: Wallet },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: ClientReceiptList,
    auto: false,
  },
  /**
   * `GET /client-receipts/collected/user/:userId` — what one staff member
   * collected, per currency. Separate from `listClientReceiptsCollectedBy`
   * (the rows): one op per independent read.
   */
  getClientReceiptsCollected: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientReceiptKeys.collected({ userId: params.userId }),
    invalidateKey: clientReceiptKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return clientReceiptsService.collected(userId);
    },
    auto: false,
  },
  listClientReceiptsCollectedBy: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { collectedByUserId: "", page: 1, limit: 10 },
    queryKey: (params: Record<string, unknown>) =>
      clientReceiptKeys.list(params),
    invalidateKey: clientReceiptKeys.lists(),
    fetch: (params: Record<string, unknown>) => {
      const collectedByUserId =
        typeof params.collectedByUserId === "string"
          ? params.collectedByUserId
          : "";
      if (!collectedByUserId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 10,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
      return clientReceiptsService.list({
        ...listQuery(params),
        collectedByUserId,
      });
    },
    auto: false,
  },
  /**
   * A client's posted receipts still holding an advance — read by the Pay and
   * new-receipt forms and the client page to offer applying it.
   */
  listClientAdvances: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { companyId: "", currency: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientReceiptKeys.advances(
        String(params.companyId ?? ""),
        String(params.currency ?? ""),
      ),
    invalidateKey: clientReceiptKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const companyId =
        typeof params.companyId === "string" ? params.companyId : "";
      if (!companyId) return Promise.resolve([]);
      const currency =
        typeof params.currency === "string" && params.currency
          ? params.currency
          : undefined;
      return clientReceiptsService.advances({ companyId, currency });
    },
    auto: false,
  },
  /**
   * One receipt with its allocations. Opened to view it; the edit form reads
   * the same op for the allocations the list rows do not carry.
   */
  getClientReceipt: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientReceiptKeys.detail(String(params.id ?? "")),
    invalidateKey: clientReceiptKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return clientReceiptsService.getOne(id);
    },
    component: ClientReceiptView,
    auto: true,
  },
  createClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      clientReceiptsService.create(body as TCreateClientReceiptData),
    component: ClientReceiptFormModal,
    auto: true,
    onSuccess,
  },
  updateClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateClientReceiptData;
      return clientReceiptsService.update(id, body);
    },
    component: ClientReceiptFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`client_receipts:post`) — a draft settles nothing. */
  postClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      clientReceiptsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("clientReceipts.post.title"),
      description: () => opT("clientReceipts.post.description"),
      confirmLabel: () => opT("clientReceipts.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onSettled,
  },
  /** Setting an advance against invoices settles them — the same grant as posting. */
  allocateClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TAllocateClientReceiptData;
      return clientReceiptsService.allocate(id, body);
    },
    component: AllocateReceiptModal,
    auto: true,
    onSuccess: onSettled,
  },
  /** Money out of a cash account back to the client — its own grant. */
  refundClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionExtraAction.REFUND,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TRefundClientReceiptData;
      return clientReceiptsService.refund(id, body);
    },
    component: RefundAdvanceModal,
    auto: true,
    onSuccess: (result: unknown, vars: unknown, ops: OpsBag) => {
      onSettled(result, vars, ops);
      invalidateQueriesKey(["cash-accounts"]);
    },
  },
  /** Reverses a posted receipt — opened with it, to ask for the reason. */
  cancelClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelClientReceiptData;
      return clientReceiptsService.cancel(id, body);
    },
    component: CancelClientReceiptModal,
    auto: true,
    onSuccess: onSettled,
  },
  sendClientReceiptEmail: {
    kind: "mutation" as const,
    toast: {
      success: "salesDocuments.email.sent",
      error: "salesDocuments.email.failed",
    },
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      clientReceiptsService.sendEmail((vars as { id: string }).id),
    auto: false,
  },
  deleteClientReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENT_RECEIPTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      clientReceiptsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
