import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelPurchaseData,
  type TCreatePurchaseData,
  type TPostPurchaseResponse,
  type TUpdateInputTaxRecordData,
  type TUpdatePurchaseData,
} from "@payback-billing/contracts";
import {
  BadgeCheck,
  Ban,
  CircleCheck,
  FilePen,
  Landmark,
  ReceiptText,
  Scale,
} from "lucide-react";
import { notify } from "~/components/layout-ui/toast";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { goodsReceiptKeys } from "~/features/goods-receipts/query-keys";
import { inventoryMovementKeys } from "~/features/inventory-movements/query-keys";
import { productKeys } from "~/features/products/query-keys";
import { inputTaxRecordsService, purchasesService } from "../api";
import { InputTaxList } from "../list/input-tax-list";
import { inputTaxKeys, purchaseKeys } from "../query-keys";
import { CancelPurchaseModal } from "../form/cancel-purchase-modal";
import { PurchaseFormModal } from "../form/purchase-form-modal";
import { PurchaseList } from "../list/purchase-list";
import { PurchaseView } from "../view/purchase-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listPurchases");
  invalidateQueriesKey(purchaseKeys.all);
};

/**
 * Posting and cancelling reach beyond the invoice: a bill moves stock, and an
 * invoice changes what is left to bill on the receipts.
 */
const onPosted = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(productKeys.all);
  invalidateQueriesKey(inventoryMovementKeys.all);
  invalidateQueriesKey(goodsReceiptKeys.all);
  invalidateQueriesKey(inputTaxKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "supplierId"]),
  purchaseDate: params.purchaseDate as never,
});

/** A sum of money on a stat card, to two places. */
const money2 = (value: number) =>
  value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Op params → the input tax register query — shared by the list and its totals. */
const inputTaxQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["taxPeriod", "supplierId"]),
  isClaimed: params.isClaimed === true || undefined,
  isFbrMatched: params.isFbrMatched === true || undefined,
});

export const purchaseOpsCore = {
  listPurchases: {
    kind: "query" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: purchaseKeys.list,
    invalidateKey: purchaseKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      purchasesService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        purchasesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.purchases", icon: ReceiptText },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: PurchaseList,
    auto: false,
  },
  /**
   * One invoice with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getPurchase: {
    kind: "query" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      purchaseKeys.detail(String(params.id ?? "")),
    invalidateKey: purchaseKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return purchasesService.getOne(id);
    },
    component: PurchaseView,
    auto: true,
  },
  /**
   * A supplier's unpaid invoices — no UI of its own; the supplier payment
   * form reads it to allocate against. See `outstandingPurchasesOps`.
   */
  listOutstandingPurchases: {
    kind: "query" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.READ,
    },
    initialParams: { supplierId: "" },
    queryKey: (params: Record<string, unknown>) =>
      purchaseKeys.outstanding(
        String(params.supplierId ?? ""),
        String(params.currency ?? ""),
      ),
    invalidateKey: purchaseKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const supplierId =
        typeof params.supplierId === "string" ? params.supplierId : "";
      if (!supplierId) return Promise.resolve([]);
      return purchasesService.outstanding(
        supplierId,
        typeof params.currency === "string" && params.currency
          ? params.currency
          : undefined,
      );
    },
    auto: false,
  },
  /** The input tax register — one line per posted purchase invoice. */
  listInputTaxRecords: {
    kind: "query" as const,
    permission: {
      resource: EResource.INPUT_TAX,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: inputTaxKeys.list,
    invalidateKey: inputTaxKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      inputTaxRecordsService.list(inputTaxQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        inputTaxRecordsService.getListStats(inputTaxQuery(params)),
      cards: [
        { key: "total", label: "listStats.purchases", icon: ReceiptText },
        { key: "value", label: "listStats.taxableValue", icon: Scale, format: money2 },
        { key: "salesTax", label: "listStats.inputTax", icon: Landmark, format: money2 },
        { key: "claimedTax", label: "listStats.claimedTax", icon: BadgeCheck, format: money2 },
      ],
    },
    component: InputTaxList,
    auto: false,
  },
  /** Mark a register line claimed, or matched with FBR. */
  updateInputTaxRecord: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.INPUT_TAX,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateInputTaxRecordData;
      return inputTaxRecordsService.update(id, body);
    },
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listInputTaxRecords");
      invalidateQueriesKey(inputTaxKeys.all);
    },
  },
  createPurchase: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      purchasesService.create(body as TCreatePurchaseData),
    component: PurchaseFormModal,
    auto: true,
    onSuccess,
  },
  updatePurchase: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdatePurchaseData;
      return purchasesService.update(id, body);
    },
    component: PurchaseFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`purchases:post`) — saving a draft owes nothing. */
  postPurchase: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      purchasesService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("purchases.post.title"),
      description: () => opT("purchases.post.description"),
      confirmLabel: () => opT("purchases.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: (result: unknown, vars: unknown, ops: OpsBag) => {
      // Posted, but the invoice disagrees with what was received — a rate or
      // a quantity. Each difference is shown for someone to look at.
      for (const warning of (result as TPostPurchaseResponse | null)
        ?.warnings ?? []) {
        notify.warning(warning);
      }
      onPosted(result, vars, ops);
    },
  },
  /** Reverses a posted invoice — opened with it, to ask for the reason. */
  cancelPurchase: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelPurchaseData;
      return purchasesService.cancel(id, body);
    },
    component: CancelPurchaseModal,
    auto: true,
    onSuccess: onPosted,
  },
  deletePurchase: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASES,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      purchasesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
