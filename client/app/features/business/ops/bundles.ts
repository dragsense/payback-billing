import { pickOps, type OpConfig } from "~/ops";
import { geoLookupPickerOps } from "~/features/lookups/ops/bundles";
import { ownerFieldsOps } from "~/features/user/ops/bundles";
import { businessOpsCore } from "./core";

/**
 * The controls the business form mounts: the company fieldset's country and
 * province pickers, and — on create only — the owner block.
 *
 * These live with the business feature because they are a property of its form,
 * not of whichever page happens to show it. A host picks the form's op and
 * spreads this beside it.
 */
export const businessFormDeps = (
  opts: { owner?: boolean } = {},
): Record<string, OpConfig> => ({
  ...geoLookupPickerOps(),
  // An existing business's owner is not reassigned from the form, so edit
  // mounts no owner block and needs no user picker.
  ...(opts.owner ? ownerFieldsOps() : {}),
});

/** Create a business: the op plus everything its form mounts. */
export const businessCreateOps = (): Record<string, OpConfig> => ({
  ...pickOps(businessOpsCore, ["createBusiness"]),
  ...businessFormDeps({ owner: true }),
});
