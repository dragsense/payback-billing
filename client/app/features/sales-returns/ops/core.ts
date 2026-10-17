import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TApplyBillingCreditData,
  type TCreateBillingData,
  type TRefundClientReceiptData,
} from "@payback-billing/contracts";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { receivableKeys } from "~/features/receivables/query-keys";
import { cashAccountKeys } from "~/features/cash-accounts";
import { salesReturnsService } from "../api";
import { salesReturnKeys } from "../query-keys";
import { ApplyCreditModal } from "../form/apply-credit-modal";
import { RefundCreditModal } from "../form/refund-credit-modal";
import { SalesReturnFormModal } from "../form/sales-return-form-modal";
import { SalesReturnList } from "../list/sales-return-list";

const read = { resource: EResource.BILLINGS, action: EPermissionAction.READ };

/** A return changes what the client owes — and brings stock back. */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSalesReturns");
  invalidateQueriesKey(["billings"]);
  invalidateQueriesKey(receivableKeys.all);
  invalidateQueriesKey(["products"]);
};

export const salesReturnOpsCore = {
  listSalesReturns: {
    kind: "query" as const,
    permission: read,
    initialParams: { page: 1, limit: 20 },
    queryKey: salesReturnKeys.list,
    invalidateKey: salesReturnKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      salesReturnsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search: typeof params.search === "string" ? params.search : undefined,
        ...pickDefined(params, ["status", "companyId"]),
        issueDate: params.issueDate as never,
      }),
    component: SalesReturnList,
    auto: false,
  },
  /** One client's sales invoices — fetched once a client is chosen. */
  listReturnInvoices: {
    kind: "query" as const,
    permission: read,
    initialParams: { companyId: "" },
    queryKey: salesReturnKeys.invoices,
    invalidateKey: salesReturnKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const companyId =
        typeof params.companyId === "string" ? params.companyId : "";
      if (!companyId) return Promise.resolve(null);
      return salesReturnsService.invoices(
        companyId,
        typeof params.search === "string" && params.search
          ? params.search
          : undefined,
      );
    },
    auto: false,
  },
  /** One invoice's lines, with what is left to return — fetched once it is chosen. */
  getReturnableLines: {
    kind: "query" as const,
    permission: read,
    initialParams: { billingId: "" },
    queryKey: salesReturnKeys.returnable,
    invalidateKey: salesReturnKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const billingId =
        typeof params.billingId === "string" ? params.billingId : "";
      if (!billingId) return Promise.resolve([]);
      return salesReturnsService.returnable(billingId);
    },
    auto: false,
  },
  createSalesReturn: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      salesReturnsService.create(body as TCreateBillingData),
    component: SalesReturnFormModal,
    auto: true,
    onSuccess,
  },
  /** Setting credit against an invoice settles it — the same grant as paying. */
  applySalesReturnCredit: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.PAY,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TApplyBillingCreditData;
      return salesReturnsService.applyCredit(id, body);
    },
    component: ApplyCreditModal,
    auto: true,
    onSuccess,
  },
  /** Pay a credit note's credit back to the client in cash. */
  refundSalesReturnCredit: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionExtraAction.REFUND,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TRefundClientReceiptData;
      return salesReturnsService.refundCredit(id, body);
    },
    component: RefundCreditModal,
    auto: true,
    onSuccess: (r: unknown, v: unknown, ops: OpsBag) => {
      onSuccess(r, v, ops);
      // Money left an account: its balance and book move.
      invalidateQueriesKey(cashAccountKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
