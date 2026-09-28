import { pickOps, type OpConfig } from "~/ops";
import { geoLookupPickerOps } from "~/features/lookups/ops/bundles";
import { companyOpsCore } from "./core";

/**
 * The company edit form plus the address pickers it mounts. Any page that shows
 * a company and lets it be edited picks this.
 */
export const companyEditOps = (): Record<string, OpConfig> => ({
  ...pickOps(companyOpsCore, ["updateCompany"]),
  ...geoLookupPickerOps(),
});
