import {
  EPermissionAction,
  EResource,
  type TCreateBusinessWithUserData,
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
import { CreateBusinessModal } from "../form/create-business-modal";
import { EditBusinessModal } from "../form/edit-business-modal";
import { BusinessList } from "../list/business-list";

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
      businessesService.create(body as TCreateBusinessWithUserData),
    component: CreateBusinessModal,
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
    component: EditBusinessModal,
    auto: true,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
