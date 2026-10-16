import { pickOps, type OpConfig } from "~/ops";
import { filesOpsCore } from "~/features/files";
import { geoLookupPickerOps } from "~/features/lookups/ops/bundles";
import { companyOpsCore } from "./core";

/**
 * The company edit form plus the address pickers and logo upload it mounts. Any page that shows
 * a company and lets it be edited picks this.
 */
export const companyEditOps = (): Record<string, OpConfig> => ({
  ...pickOps(companyOpsCore, ["updateCompany"]),
  ...geoLookupPickerOps(),
  // The logo field.
  ...pickOps(filesOpsCore, ["uploadFile"]),
});
