import {
  EPermissionAction,
  EResource,
  type TUpdateClientData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  pickOps,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { clientsService } from "../api";
import { clientOpsCore } from "./core";
import { clientKeys } from "../query-keys";
import { clientSubscriptionOpsCore } from "~/features/client-subscription";
import { clientSubscriptionKeys } from "~/features/client-subscription/query-keys";
import { companyInformationOpsCore } from "~/features/company-information";
import { AssignSubscriptionModal } from "../form/assign-subscription-modal";
import { EditClientCompanyModal } from "../form/edit-client-modal";
import { ClientDetail } from "../view/client-detail";

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getClient");
  refetchOp(ops, "listClientSubscriptionsForClient");
  refetchOp(ops, "getClientBillingSummary");
  refetchOp(ops, "getCompanyInformationForUser");
  refetchOp(ops, "getCompanyProfilesForUser");
  invalidateQueriesKey(clientKeys.all);
  invalidateQueriesKey(clientSubscriptionKeys.lists());
};

export const clientDetailOpsCore = {
  getClient: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientKeys.detail(String(params.id ?? "")),
    invalidateKey: clientKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return clientsService.getOne(id);
    },
    component: ClientDetail,
    auto: false,
  },
  /** `GET /clients/:id/billing-summary` — independent of `getClient`. */
  getClientBillingSummary: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { clientId: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientKeys.billingSummary(String(params.clientId ?? "")),
    invalidateKey: clientKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const clientId =
        typeof params.clientId === "string" ? params.clientId : "";
      if (!clientId) return Promise.resolve(null);
      return clientsService.getBillingSummary(clientId);
    },
    auto: false,
  },
  ...pickOps(clientOpsCore, ["listClientCompanyProfileOptions"]),
  ...pickOps(companyInformationOpsCore, [
    "getCompanyInformationForUser",
    "getCompanyProfilesForUser",
  ]),
  /** `PATCH /clients/:id` — currently only the company profile tabs. */
  updateClientCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (body: unknown) => {
      const { id, ...rest } = body as { id: string } & TUpdateClientData;
      return clientsService.update(id, rest);
    },
    component: EditClientCompanyModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  ...pickOps(clientSubscriptionOpsCore, {
    listClientSubscriptionsForClient: true,
    assignClientSubscription: {
      component: AssignSubscriptionModal,
      onSuccess: refreshDetail,
    },
    cancelClientSubscription: { onSuccess: refreshDetail },
    suspendClientSubscription: { onSuccess: refreshDetail },
    expireClientSubscription: { onSuccess: refreshDetail },
  }),
} satisfies Record<string, OpConfig>;
