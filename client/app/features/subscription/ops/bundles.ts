import { pickOps, type OpConfig } from "~/ops";
import { taxLookupPickerOps } from "~/features/lookups/ops/bundles";
import { subscriptionOpsCore } from "./core";

/**
 * The plan form and the invoice-tax catalogue pickers it mounts. The rates a
 * plan seeds onto its invoices are picked from the same catalogues a billing
 * uses, so those pickers travel with the form.
 */
export const subscriptionFormOps = (): Record<string, OpConfig> => ({
  ...pickOps(subscriptionOpsCore, ["createSubscription", "updateSubscription"]),
  ...taxLookupPickerOps(),
});
