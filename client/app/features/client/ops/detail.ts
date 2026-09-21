import { createOps, pickOps, refetchOp, type OpsBag } from "~/ops";
// Direct bundle imports — the billings barrel composes client ops, so going
// through it here would make the two barrels import each other.
import { billingsForRecipientOps } from "~/features/billings/ops/bundles";
import { clientSubscriptionSectionOps } from "~/features/client-subscription/ops/bundles";
import { companyInformationOpsCore } from "~/features/company-information";
import { clientOpsCore } from "./core";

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
};

export const clientDetailOps = createOps({
  id: "client-detail",
  scope: "page",
  ops: [
    pickOps(clientOpsCore, [
      "getClient",
      "updateClientCompany",
      "listClientCompanyProfileOptions",
    ]),
    pickOps(clientOpsCore, {
      deactivateClient: { onSuccess: refreshDetail },
      activateClient: { onSuccess: refreshDetail },
    }),
    pickOps(companyInformationOpsCore, [
      "getCompanyInformationForUser",
      "getCompanyProfilesForUser",
    ]),
    // Billing block, scoped to this client's portal user as recipient.
    billingsForRecipientOps(),
    // Subscriptions block: the card, history modal and assign flow — the plan
    // cards come with it.
    clientSubscriptionSectionOps(refreshDetail),
  ],
});
