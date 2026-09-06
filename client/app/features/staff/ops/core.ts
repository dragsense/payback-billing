import {
  EPermissionAction,
  EResource,
  type TCreateStaffData,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { staffService } from "../api";
import { staffKeys } from "../query-keys";
import { CreateStaffModal } from "../form/create-staff-modal";
import { EditStaffModal } from "../form/edit-staff-modal";
import { StaffList } from "../list/staff-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listStaff");
  invalidateQueriesKey(staffKeys.lists());
};

export const staffOpsCore = {
  listStaff: {
    kind: "query" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: staffKeys.list,
    invalidateKey: staffKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      staffService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search: typeof params.search === "string" ? params.search : undefined,
        _relations: ["user"],
      }),
    component: StaffList,
    auto: false,
  },
  createStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) => staffService.create(body as TCreateStaffData),
    component: CreateStaffModal,
    auto: true,
    onSuccess,
  },
  updateStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateStaffData;
      return staffService.update(id, body);
    },
    component: EditStaffModal,
    auto: true,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
