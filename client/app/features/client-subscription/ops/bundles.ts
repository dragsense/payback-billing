import {
  composeSuccess,
  pickOps,
  type OpConfig,
  type OpsBag,
} from "~/ops";
// Direct core import — see the note in the business-subscription bundle.
import { clientSubscriptionPlanOpsCore } from "~/features/client-subscription-plan/ops/core";
import { clientSubscriptionOpsCore } from "./core";

type OpSuccess = (result: unknown, vars: unknown, ops: OpsBag) => void;

/**
 * The subscriptions panel for one client, as a reusable op bundle.
 *
 * Mirrors `businessSubscriptionSectionOps`: the plan picker belongs to the
 * assign-subscription modal that lives in this module, so the host page never
 * picks `listClientSubscriptionPlanOptions` itself.
 */
export const clientSubscriptionSectionOps = (
  onChange?: OpSuccess,
): Record<string, OpConfig> => ({
  ...pickOps(clientSubscriptionOpsCore, {
    listClientSubscriptionsForClient: true,
    listClientSubscriptionHistory: true,
    activateClientSubscription: {
      onSuccess: composeSuccess(
        clientSubscriptionOpsCore.activateClientSubscription.onSuccess,
        onChange,
      ),
    },
    suspendClientSubscription: {
      onSuccess: composeSuccess(
        clientSubscriptionOpsCore.suspendClientSubscription.onSuccess,
        onChange,
      ),
    },
    cancelClientSubscription: {
      onSuccess: composeSuccess(
        clientSubscriptionOpsCore.cancelClientSubscription.onSuccess,
        onChange,
      ),
    },
  }),
  // Plan cards mounted inside `AssignSubscriptionModal`.
  ...pickOps(clientSubscriptionPlanOpsCore, [
    "listClientSubscriptionPlanOptions",
  ]),
});
