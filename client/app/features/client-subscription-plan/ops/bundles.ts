import { pickOps, type OpConfig } from "~/ops";
import { taxLookupPickerOps } from "~/features/lookups/ops/bundles";
import { clientSubscriptionPlanOpsCore } from "./core";

/**
 * The plan form and the invoice-tax catalogue pickers it mounts — the rates a
 * plan seeds onto its invoices come from the same catalogues a billing uses.
 */
export const clientSubscriptionPlanFormOps = (): Record<string, OpConfig> => ({
  ...pickOps(clientSubscriptionPlanOpsCore, [
    "createClientSubscriptionPlan",
    "updateClientSubscriptionPlan",
  ]),
  ...taxLookupPickerOps(),
});
