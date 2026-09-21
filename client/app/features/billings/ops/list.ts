import { createOps } from "~/ops";
import { billingsSectionOps } from "./bundles";

/**
 * Billings list page — the billings section as-is, with the recipient picker
 * turned on because nothing here fixes who the billing is for.
 */
export const billingsPageOps = createOps({
  id: "billings-page",
  scope: "page",
  ops: billingsSectionOps({ recipientPicker: true }),
});
