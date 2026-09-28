import { createOps, pickOps } from "~/ops";
import { lookupsOpsCore } from "./core";
import { countryIdPickerOps } from "./bundles";

/**
 * The lookups page: the catalogue list with its tabs and row actions, plus the
 * country picker its province form needs.
 */
export const lookupsPageOps = createOps({
  id: "lookups-page",
  scope: "page",
  ops: [
    pickOps(lookupsOpsCore, [
      "listLookups",
      "createLookup",
      "updateLookup",
      "deleteLookup",
      "restoreLookup",
    ]),
    countryIdPickerOps(),
  ],
});
