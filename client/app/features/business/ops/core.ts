import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type IImpersonationLink,
  type TCreateBusinessData,
  type TUpdateBusinessData,
  type TOperatorTwoFactorData,
  type TResetBusinessAdminPasswordData,
  type TUpdateBusinessAdminData,
} from "@payback-billing/contracts";
import { Ban, Building2, CircleCheck } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import { businessesService } from "../api";
import { businessKeys } from "../query-keys";
import { BusinessFormModal } from "../form/business-form-modal";
import { BusinessList } from "../list/business-list";
import { BusinessDetail } from "../view/business-detail";

/**
 * Every op business owns — list page and detail page alike. Pages pick what
 * they need (`list.ts`, `detail.ts`). Core defines ops; it never picks another
 * module's. Cross-module composition happens in `detail.ts`.
 */
const refetchAdmin = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusinessAdmin");
};

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listBusinesses");
  invalidateQueriesKey(businessKeys.lists());
};

/**
 * "Open business" link lives on the business's own host, so a new tab gets
 * its own session and this tab stays signed in as the caller (old Payback
 * behavior). Popup blocked → same-tab fallback (this tab's host cookies are
 * still untouched, so Back returns to the caller's session).
 */
function openImpersonationLink({ redirectUrl }: IImpersonationLink) {
  // New tab only, as old Payback did — the current window keeps its session.
  // No "noopener" feature: with it `window.open` always returns null, so the
  // opener is cut by hand instead.
  const tab = window.open(redirectUrl, "_blank");
  if (tab) tab.opener = null;
}

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["createdAt"]),
});

export const businessOpsCore = {
  listBusinesses: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: businessKeys.list,
    invalidateKey: businessKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      businessesService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        businessesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.businesses", icon: Building2 },
        { key: "active", label: "listStats.active", icon: CircleCheck },
        { key: "suspended", label: "listStats.suspended", icon: Ban },
      ],
    },
    component: BusinessList,
    auto: false,
  },
  createBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessesService.create(body as TCreateBusinessData),
    component: BusinessFormModal,
    auto: true,
    onSuccess,
  },
  updateBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBusinessData;
      return businessesService.update(id, body);
    },
    component: BusinessFormModal,
    auto: true,
    onSuccess,
  },
  getBusiness: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      businessKeys.detail(String(params.id ?? "")),
    invalidateKey: businessKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return businessesService.getOne(id, {
        _relations: ["user"],
      });
    },
    component: BusinessDetail,
    auto: false,
  },
  deleteBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      businessesService.remove((vars as { id: string }).id),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("businesses.deleteConfirm.title"),
      description: () => opT("businesses.deleteConfirm.description"),
      confirmLabel: () => opT("businesses.deleteConfirm.confirmLabel"),
    },
    auto: false,
    onSuccess,
  },
  /** Blocks the owner's login and cancels every schedule in the tenant. */
  deactivateBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionExtraAction.DEACTIVATE,
    },
    mutate: (vars: unknown) =>
      businessesService.deactivate((vars as { id: string }).id),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("businesses.deactivate.confirmTitle"),
      description: () => opT("businesses.deactivate.confirmDescription"),
      confirmLabel: () => opT("businesses.deactivate.action"),
    },
    auto: false,
    onSuccess,
  },
  activateBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionExtraAction.ACTIVATE,
    },
    mutate: (vars: unknown) =>
      businessesService.activate((vars as { id: string }).id),
    confirm: {
      tone: "default" as const,
      title: () => opT("businesses.activate.confirmTitle"),
      description: () => opT("businesses.activate.confirmDescription"),
      confirmLabel: () => opT("businesses.activate.action"),
    },
    auto: false,
    onSuccess,
  },
  restoreBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessesService.restore((vars as { id: string }).id),
    confirm: {
      title: () => opT("businesses.restoreConfirm.title"),
      description: () => opT("businesses.restoreConfirm.description"),
      confirmLabel: () => opT("businesses.restoreConfirm.confirmLabel"),
    },
    auto: false,
    onSuccess,
  },
  /** Platform owner "open business" — no form, confirm + direct action. */
  impersonateBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionExtraAction.IMPERSONATE,
    },
    toast: false as const,
    mutate: (vars: unknown) =>
      businessesService.impersonate(
        (vars as { businessId: string }).businessId,
      ),
    confirm: {
      tone: "default" as const,
      title: () => opT("businesses.impersonate.confirmTitle"),
      description: () => opT("businesses.impersonate.confirmDescription"),
      confirmLabel: () => opT("businesses.impersonate.confirmLabel"),
    },
    auto: false,
    onSuccess: (result: unknown) => {
      openImpersonationLink(result as IImpersonationLink);
    },
    onError: (error: Error) => {
      console.error("[business.impersonateBusiness]", error.message);
    },
  },
  /** Business owner "open business" — no form, confirm + direct action. */
  impersonateMyBusiness: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionExtraAction.IMPERSONATE,
    },
    toast: false as const,
    mutate: () => businessesService.impersonateMyBusiness(),
    confirm: {
      tone: "default" as const,
      title: () => opT("dashboard.owner.openBusiness.confirmTitle"),
      description: () => opT("dashboard.owner.openBusiness.confirmDescription"),
      confirmLabel: () => opT("dashboard.owner.openBusiness.confirmLabel"),
    },
    auto: false,
    onSuccess: (result: unknown) => {
      openImpersonationLink(result as IImpersonationLink);
    },
    onError: (error: Error) => {
      console.error("[business.impersonateMyBusiness]", error.message);
    },
  },
  /** The business's ADMIN account — platform owner, or the business's owner. */
  getBusinessAdmin: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      businessKeys.admin(String(params.id ?? "")),
    invalidateKey: businessKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return businessesService.getAdmin(id);
    },
    auto: false,
  },
  updateBusinessAdmin: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBusinessAdminData;
      return businessesService.updateAdmin(id, body);
    },
    auto: false,
    onSuccess: refetchAdmin,
  },
  resetBusinessAdminPassword: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TResetBusinessAdminPasswordData;
      return businessesService.resetAdminPassword(id, body);
    },
    auto: false,
  },
  setBusinessAdminTwoFactor: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TOperatorTwoFactorData;
      return businessesService.setAdminTwoFactor(id, body);
    },
    auto: false,
    onSuccess: refetchAdmin,
  },
} satisfies Record<string, OpConfig>;
