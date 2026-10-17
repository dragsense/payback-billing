import {
  EPermissionAction,
  EResource,
  type ICompany,
} from "@payback-billing/contracts";
import { apiRequest, buildApiUrl } from "~/lib/api";
import {
  createOps,
  pickOps,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
// Direct bundle imports — the billings barrel composes client ops, so going
// through it here would make the two barrels import each other.
import { billingsForRecipientOps } from "~/features/billings/ops/bundles";
import { clientAdvanceOps } from "~/features/client-receipts/ops/bundles";
import { clientSubscriptionSectionOps } from "~/features/client-subscription/ops/bundles";
import { profileOpsCore } from "~/features/profile";
import { clientOpsCore } from "./core";
import { clientFormDeps } from "./bundles";
import { userEditOps } from "~/features/user/ops/bundles";
import { userOpsCore } from "~/features/user/ops/core";

/**
 * Where the client detail page's ops are composed.
 *
 * Client's own ops are picked from `core`; the billing and subscription blocks
 * are taken as bundles from the modules that own them, each carrying its own
 * dependencies (plan cards, tax selects, uploads) — so this page never picks
 * an op it does not itself use.
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getClient");
  refetchOp(ops, "getOutstandingBillings");
  refetchOp(ops, "getClientCompanies");
};

/**
 * This page's own company query, declared here rather than picked from a
 * shared catalog.
 *
 * An NTN is not unique across owners — the same NTN may appear under a
 * business and under a client — so a company is never looked up by NTN or by
 * user. It is looked up by the record that owns it: `?clientId=` returns only
 * this client's companies and can never surface another owner's row.
 */
const getClientCompanies: OpConfig = {
  kind: "query",
  permission: {
    resource: EResource.COMPANY,
    action: EPermissionAction.READ,
  },
  initialParams: { clientId: "" },
  queryKey: (params: Record<string, unknown>) =>
    ["companies", "client", String(params.clientId ?? "")] as const,
  invalidateKey: ["companies"] as const,
  fetch: async (params: Record<string, unknown>) => {
    const clientId = typeof params.clientId === "string" ? params.clientId : "";
    if (!clientId) return [];
    // Dedicated endpoint: the client's company via `clients.companyId`. The
    // page renders a list, so the single company is wrapped in one.
    const company = await apiRequest<ICompany | null>(
      buildApiUrl(`/clients/${clientId}/company`),
      "GET",
    );
    return company ? [company] : [];
  },
  // Always fresh: the companies are edited from several places, so a cached
  // copy is easily stale.
  queryOptions: { staleTime: 0, refetchOnMount: "always" },
  auto: false,
};

export const clientDetailOps = createOps({
  id: "client-detail",
  scope: "page",
  ops: [
    pickOps(clientOpsCore, [
      "getClient",
      "updateClient",
      "updateClientCompany",
      "updateClientPortal",
    ]),
    { getClientCompanies },
    // The portal user behind this client: personal details and a password the
    // operator can set — the same pair the business detail page uses.
    pickOps(profileOpsCore, ["getUserProfile", "updateUserProfile"]),
    pickOps(userOpsCore, ["getUser", "setUserPassword"]),
    // Billing block, scoped to this client's portal user as recipient.
    // What the edit-company form mounts, plus editing the person.
    clientFormDeps(),
    userEditOps(),
    // "Advance available" under the company, with Apply.
    clientAdvanceOps(),
    // Subscriptions block: the card, history modal and assign flow — the plan
    // cards come with it.
    clientSubscriptionSectionOps(refreshDetail),
  ],
});
