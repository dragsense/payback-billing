import { pickOps, type OpConfig } from "~/ops";
import { lookupsOpsCore } from "./core";

/**
 * The six invoice-tax catalogue pickers, plus the create op they need for
 * "add a rate that isn't listed yet".
 *
 * Hosts pick this bundle rather than the individual picker ops: the billing form
 * and both subscription-plan forms show all six, and the set is a property of
 * that form, not of the page mounting it.
 */
export const taxLookupPickerOps = (): Record<string, OpConfig> =>
  pickOps(lookupsOpsCore, [
    "pickTaxRate",
    "pickHsCode",
    "pickUom",
    "pickSaleType",
    "pickSro",
    "pickItemNo",
    // Inline create from inside a picker.
    "createLookup",
  ]);

/**
 * A company address's country and province pickers — the business and client
 * forms, and anywhere else a company fieldset appears.
 */
export const geoLookupPickerOps = (): Record<string, OpConfig> =>
  pickOps(lookupsOpsCore, ["pickCountry", "pickProvince"]);

/** The country picker that stores an id — the province catalogue's own form. */
export const countryIdPickerOps = (): Record<string, OpConfig> =>
  pickOps(lookupsOpsCore, ["pickCountryId"]);
