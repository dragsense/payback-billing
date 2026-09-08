import { EPermissionAction, EResource } from "@payback-billing/contracts";
import { billingsService, billingKeys } from "~/features/billings";
import type { OpConfig } from "~/ops";
import { staffService } from "../api";
import { staffKeys } from "../query-keys";
import { StaffDetail } from "../view/staff-detail";

export const staffDetailOpsCore = {
  getStaff: {
    kind: "query" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      staffKeys.detail(String(params.id ?? "")),
    invalidateKey: staffKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return staffService.getOne(id);
    },
    component: StaffDetail,
    auto: false,
  },
  /**
   * `GET /billings/collected/user/:userId` — totals by currency, separate
   * from `listBillingsForStaff` (the row-level list) per this project's
   * loose-coupling convention: one op per independent read, not a bundled
   * field.
   */
  getStaffCollected: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.collected({ userId: params.userId }),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return billingsService.collected(userId);
    },
    auto: false,
  },
  /** Billings this staff member recorded a payment for (`collectedByUserId`). */
  listBillingsForStaff: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { collectedByUserId: "", page: 1, limit: 10 },
    queryKey: billingKeys.list,
    invalidateKey: billingKeys.lists(),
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
      return billingsService.list({
        collectedByUserId,
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 10),
      });
    },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
