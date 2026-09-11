import {
  EPermissionAction,
  EResource,
  type TCreateBusinessData,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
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
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listBusinesses");
  invalidateQueriesKey(businessKeys.lists());
};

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
      businessesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search:
          typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
      }),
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
    confirm: { tone: "destructive" as const },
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
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
