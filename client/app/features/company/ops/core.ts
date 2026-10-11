import {
  EPermissionAction,
  EResource,
  type TUpdateCompanyData,
} from "@payback-billing/contracts";
import { BadgeCheck, Building2, ShoppingCart, Store } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { companiesService } from "../api";
import { companyKeys } from "../query-keys";
import { CompanyFormModal } from "../form/company-form-modal";
import { CompanyDetail } from "../view/company-detail";
import { CompaniesList } from "../list/companies-list";

const refreshCompanies = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listCompaniesPage");
  invalidateQueriesKey(companyKeys.all);
};

/**
 * Editing a company, wherever it is shown. A business detail page, a client
 * detail page and an integration row all open this same op — the record is the
 * same shape and the same rules apply to all three.
 */
/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search:
    typeof params.search === "string" && params.search
      ? params.search
      : undefined,
  type:
    typeof params.type === "string" && params.type
      ? (params.type as never)
      : undefined,
  createdAt: params.createdAt as never,
  deleted: params.deleted === true || undefined,
});

export const companyOpsCore = {
  /** Company options (e.g. the billing recipient picker) — no UI of its own. */
  listCompanies: {
    kind: "query" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: companyKeys.list,
    invalidateKey: companyKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      companiesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        search:
          typeof params.search === "string" ? params.search : undefined,
      }),
    auto: false,
  },
  /** The companies page — just the companies, with search, side and trash filters. */
  listCompaniesPage: {
    kind: "query" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: companyKeys.list,
    invalidateKey: companyKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      companiesService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        companiesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.companies", icon: Building2 },
        { key: "sellers", label: "listStats.sellers", icon: Store },
        { key: "buyers", label: "listStats.buyers", icon: ShoppingCart },
        { key: "registered", label: "listStats.registered", icon: BadgeCheck },
      ],
    },
    component: CompaniesList,
    auto: false,
  },
  deleteCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      companiesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshCompanies,
  },
  restoreCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      companiesService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess: refreshCompanies,
  },
  /** One company, with its detail page as the UI. */
  getCompany: {
    kind: "query" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      companyKeys.detail(String(params.id ?? "")),
    invalidateKey: companyKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return companiesService.getOne(id);
    },
    component: CompanyDetail,
    auto: false,
  },
  updateCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.COMPANY,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateCompanyData;
      return companiesService.update(id, body);
    },
    component: CompanyFormModal,
    auto: true,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getCompany");
      invalidateQueriesKey(companyKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
