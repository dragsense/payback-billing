import {
  composeSuccess,
  pickOps,
  type OpConfig,
  type OpsBag,
} from "~/ops";
// Direct core import — cores are pure, so reaching one through its deep path
// keeps feature barrels from importing each other.
import { subscriptionOpsCore } from "~/features/subscription/ops/core";
import { businessSubscriptionOpsCore } from "./core";

type OpSuccess = (result: unknown, vars: unknown, ops: OpsBag) => void;

/**
 * The subscription panel for one business, as a reusable op bundle.
 *
 * A host page (business detail) mounts `ActiveSubscriptionCard` and the
 * activate modal — it never talks to subscription *plans* itself, so it must
 * not pick `listSubscriptionPlans` from the subscription module. That plan
 * picker is this bundle's own dependency, because the modal that renders it
 * belongs here.
 *
 * `onChange` runs after every state change, on top of the core's own refresh —
 * hosts use it to refetch whatever else their page shows (the business record,
 * its integrations, …).
 */
export const businessSubscriptionSectionOps = (
  onChange?: OpSuccess,
): Record<string, OpConfig> => ({
  ...pickOps(businessSubscriptionOpsCore, {
    getBusinessSubscription: true,
    listBusinessSubscriptionHistory: true,
    activateBusinessSubscription: {
      onSuccess: composeSuccess(
        businessSubscriptionOpsCore.activateBusinessSubscription.onSuccess,
        onChange,
      ),
    },
    suspendBusinessSubscription: {
      onSuccess: composeSuccess(
        businessSubscriptionOpsCore.suspendBusinessSubscription.onSuccess,
        onChange,
      ),
    },
    cancelBusinessSubscription: {
      onSuccess: composeSuccess(
        businessSubscriptionOpsCore.cancelBusinessSubscription.onSuccess,
        onChange,
      ),
    },
  }),
  // Plan picker mounted inside `ActivateSubscriptionModal` — the op carries
  // its own card UI, so the modal just mounts it by name.
  ...pickOps(subscriptionOpsCore, ["listSubscriptionPlans"]),
});
