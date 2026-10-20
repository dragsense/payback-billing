import { createOps, pickOps } from "~/ops";
// Deep paths, not the billings barrel — it imports billing bundles that need
// companyOpsCore, so going through it is a circular import.
import { billingsOpsCore } from "~/features/billings/ops/core";
import { billingsSectionOps } from "~/features/billings/ops/bundles";
import { companyOpsCore } from "./core";
import { companyEditOps } from "./bundles";

/**
 * The company detail page: the company itself, what it still owes, and the
 * billings raised against it — `billings.companyId` is the link, so this is
 * where they belong.
 */
export const companyDetailOps = createOps({
  id: "company-detail",
  scope: "page",
  ops: [
    pickOps(companyOpsCore, ["getCompany"]),
    companyEditOps(),
    pickOps(billingsOpsCore, ["getOutstandingBillings"]),
    billingsSectionOps(),
  ],
});
