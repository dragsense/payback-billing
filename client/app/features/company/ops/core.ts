import {
  EPermissionAction,
  EResource,
  type TUpdateCompanyData,
} from "@payback-billing/contracts";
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

/**
 * Editing a company, wherever it is shown. A business detail page, a client
 * detail page and an integration row all open this same op — the record is the
 * same shape and the same rules apply to all three.
 */
export const companyOpsCore = {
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
