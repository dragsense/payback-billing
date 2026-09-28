import { pickOps, type OpConfig } from "~/ops";
import { geoLookupPickerOps } from "~/features/lookups/ops/bundles";
import { businessIntegrationOpsCore } from "./core";

/**
 * The integrate form and the address pickers its seller-company fieldset
 * mounts. `ops` names which of the integration ops the host offers — a business
 * detail page lists and edits, while creating is driven by the plan.
 */
export const businessIntegrationSectionOps = (
  ops: readonly (keyof typeof businessIntegrationOpsCore & string)[],
): Record<string, OpConfig> => ({
  ...pickOps(businessIntegrationOpsCore, ops),
  ...geoLookupPickerOps(),
});
