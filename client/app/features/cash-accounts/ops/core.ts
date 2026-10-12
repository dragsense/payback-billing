import {
  EPermissionAction,
  EResource,
  type TCreateCashAccountData,
  type TUpdateCashAccountData,
} from "@payback-billing/contracts";
import { Banknote, CircleCheck, Landmark, Wallet } from "lucide-react";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { cashAccountsService } from "../api";
import { cashAccountKeys } from "../query-keys";
import { CashAccountFormModal } from "../form/cash-account-form-modal";
import { CashAccountList } from "../list/cash-account-list";
import { CashBookModal } from "../view/cash-book-modal";

const READ = {
  resource: EResource.CASH_ACCOUNTS,
  action: EPermissionAction.READ,
};

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listCashAccounts");
  invalidateQueriesKey(cashAccountKeys.all);
};

/** A filled-in text param, or nothing. */
const dateOnly = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["type"]),
});

export const cashAccountOpsCore = {
  listCashAccounts: {
    kind: "query" as const,
    permission: READ,
    initialParams: { page: 1, limit: 20 },
    queryKey: cashAccountKeys.list,
    invalidateKey: cashAccountKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      cashAccountsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        cashAccountsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.cashAccounts", icon: Wallet },
        { key: "cash", label: "listStats.cash", icon: Banknote },
        { key: "bank", label: "listStats.bank", icon: Landmark },
        { key: "active", label: "listStats.active", icon: CircleCheck },
      ],
    },
    component: CashAccountList,
    auto: false,
  },
  /**
   * The accounts a receipt or a payment may name: those in use, in the
   * document's currency. Searched on the server as the picker is typed in.
   */
  listCashAccountOptions: {
    kind: "query" as const,
    permission: READ,
    initialParams: { currency: "" },
    queryKey: cashAccountKeys.options,
    invalidateKey: cashAccountKeys.all,
    fetch: (params: Record<string, unknown>) =>
      cashAccountsService.list({
        page: 1,
        limit: 50,
        isActive: true,
        search: typeof params.search === "string" ? params.search : undefined,
        ...(typeof params.currency === "string" && params.currency
          ? { currency: params.currency }
          : {}),
      }),
    auto: false,
  },
  /** One account's book — opened with the account; nothing is fetched while closed. */
  getCashBook: {
    kind: "query" as const,
    permission: READ,
    initialParams: { id: "" },
    queryKey: cashAccountKeys.book,
    invalidateKey: cashAccountKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return cashAccountsService.book(id, {
        from: dateOnly(params.from),
        to: dateOnly(params.to),
      });
    },
    component: CashBookModal,
    auto: true,
  },
  createCashAccount: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CASH_ACCOUNTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      cashAccountsService.create(body as TCreateCashAccountData),
    component: CashAccountFormModal,
    auto: true,
    onSuccess,
  },
  updateCashAccount: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CASH_ACCOUNTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateCashAccountData;
      return cashAccountsService.update(id, body);
    },
    component: CashAccountFormModal,
    auto: true,
    onSuccess,
  },
  deleteCashAccount: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CASH_ACCOUNTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      cashAccountsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
