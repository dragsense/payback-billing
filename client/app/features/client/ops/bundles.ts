import { pickOps, type OpConfig } from "~/ops";
import { geoLookupPickerOps } from "~/features/lookups/ops/bundles";
import { ownerFieldsOps } from "~/features/user/ops/bundles";
import { clientOpsCore } from "./core";

/**
 * The controls a client's company fieldset mounts — its country and province
 * pickers. Edit shows only the company, so that is all it needs.
 */
export const clientFormDeps = (
  opts: { owner?: boolean } = {},
): Record<string, OpConfig> => ({
  ...geoLookupPickerOps(),
  ...(opts.owner ? ownerFieldsOps() : {}),
});

/** Create a client: the op plus the owner block and address pickers it mounts. */
export const clientCreateOps = (): Record<string, OpConfig> => ({
  ...pickOps(clientOpsCore, ["createClient"]),
  ...clientFormDeps({ owner: true }),
});
