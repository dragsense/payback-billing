import { createOps, pickOps, refetchOp, type OpsBag } from "~/ops";
import { apiKeyOpsCore } from "~/features/api-key";
import { authOpsCore } from "~/features/auth";
// Direct core/bundle imports — the billings barrel composes client ops, so
// going through it here would make the two barrels import each other.
import { billingsForRecipientOps } from "~/features/billings/ops/bundles";
import { businessIntegrationOpsCore } from "~/features/business-integration";
import { businessSubscriptionSectionOps } from "~/features/business-subscription/ops/bundles";
import { companyInformationOpsCore } from "~/features/company-information";
import { customizationOpsCore } from "~/features/customization";
import { filesOpsCore } from "~/features/files";
import { userOpsCore } from "~/features/user";
import { businessOpsCore } from "./core";

/**
 * Where the business detail page's ops are composed.
 *
 * Business's own ops are picked from `core`; every other block is taken as a
 * bundle from the module that owns it. A module's own dependencies (the plan
 * picker inside the activate-subscription modal, the tax selects inside the
 * billing form) travel with that bundle, so this page never picks an op it
 * does not itself use.
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusiness");
  refetchOp(ops, "getOutstandingBillings");
  refetchOp(ops, "getCompanyInformationForUser");
  // Integrations follow the plan — the server syncs them on every change.
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
};

export const businessDetailOps = createOps({
  id: "business-detail",
  scope: "page",
  ops: [
    pickOps(businessOpsCore, ["getBusiness"]),
    pickOps(businessOpsCore, {
      updateBusiness: { onSuccess: refreshDetail },
      deactivateBusiness: { onSuccess: refreshDetail },
      activateBusiness: { onSuccess: refreshDetail },
    }),
    // Platform-owner-only: set a new login password for this business's owner.
    pickOps(authOpsCore, ["resetBusinessPassword"]),
    // Integrations are created/enabled/disabled by the subscription plan, so
    // only listing and editing the company profile are offered here.
    pickOps(businessIntegrationOpsCore, [
      "listBusinessIntegrationsForBusiness",
      "updateBusinessIntegration",
    ]),
    pickOps(apiKeyOpsCore, ["listApiKeys", "createApiKey", "revokeApiKey"]),
    pickOps(companyInformationOpsCore, ["getCompanyInformationForUser"]),
    // Owner panel: the person behind the business, read by user's own op.
    pickOps(userOpsCore, ["getUser"]),
    // Billing block, scoped to this business owner as recipient: totals, the
    // billings list with its row actions, backups and the create form.
    billingsForRecipientOps(),
    // Subscription block: the card, the history modal and the activate flow —
    // the plan picker comes with it.
    businessSubscriptionSectionOps(refreshDetail),
    // Customization modal: the business's portal branding form.
    pickOps(customizationOpsCore, ["getBranding", "updateBranding"]),
    // Integration modal: company logo upload (also branding logos).
    pickOps(filesOpsCore, ["uploadFile"]),
  ],
});
