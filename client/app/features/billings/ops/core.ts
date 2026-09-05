import {
  EPermissionAction,
  EResource,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { billingsService } from "../api";
import { BillingsList } from "../list/billings-list";
import { billingKeys } from "../query-keys";

export const billingsOpsCore = {
  listBillings: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 30 },
    queryKey: billingKeys.list,
    invalidateKey: billingKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      billingsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 30),
        search:
          typeof params.search === "string" ? params.search : undefined,
        status:
          typeof params.status === "string"
            ? (params.status as never)
            : undefined,
      }),
    component: BillingsList,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
