import { createOps, pickOps } from "~/ops";
import { billingsSectionOps } from "~/features/billings/ops/bundles";
import { companyOpsCore } from "./core";
import { companyEditOps } from "./bundles";

/**
 * The company detail page: the company itself, and the billings raised against
 * it — `billings.companyId` is the link, so this is where they belong.
 */
export const companyDetailOps = createOps({
  id: "company-detail",
  scope: "page",
  ops: [
    pickOps(companyOpsCore, ["getCompany"]),
    companyEditOps(),
    billingsSectionOps(),
  ],
});
