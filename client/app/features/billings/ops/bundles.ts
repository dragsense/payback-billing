import { pickOps, type OpConfig } from "~/ops";
// Direct core imports — cores are pure, so reaching one through its deep path
// keeps feature barrels from importing each other (client's page ops pick
// billings ops, and billings' forms need client ops).
import { clientOpsCore } from "~/features/client/ops/core";
import { filesOpsCore } from "~/features/files/ops/core";
import { lookupsOpsCore } from "~/features/lookups/ops/core";
import { billingsOpsCore } from "./core";

type BillingFormOptions = {
  /**
   * Include the recipient picker (`listClients`). Pages that already fix the
   * recipient — a business or a client detail page — leave it out.
   */
  recipientPicker?: boolean;
};

/**
 * Everything the shared billing form and its modals read, wherever they are
 * mounted: tax selects, company-profile options and payment-proof uploads.
 *
 * Hosts pick this bundle instead of reaching into lookups / files / client
 * themselves — those ops are dependencies of billings' own UI, not of the page.
 */
export const billingFormOps = (
  opts: BillingFormOptions = {},
): Record<string, OpConfig> => ({
  // Billing form: tax selects and filing authorities.
  ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
  // Pay modal: payment proof images.
  ...pickOps(filesOpsCore, ["uploadFile"]),
  // Invoice header: which company profile the billing is issued against.
  ...pickOps(clientOpsCore, ["listClientCompanyProfileOptions"]),
  ...(opts.recipientPicker
    ? pickOps(clientOpsCore, ["listClients"])
    : {}),
});

/**
 * The billings section — the list with its filters, paging and row actions,
 * the create / import flows and the backups panel — as one reusable bundle.
 *
 * Mounted by the billings page and by the business and client detail pages
 * (there scoped to that recipient), so all three offer the same rows, modals
 * and actions from a single definition.
 */
export const billingsSectionOps = (
  opts: BillingFormOptions = {},
): Record<string, OpConfig> => ({
  ...pickOps(billingsOpsCore, [
    "listBillings",
    "createBilling",
    "importBillingsExcel",
    // Backups panel.
    "listBillingBackups",
    "createBillingBackup",
    "deleteBillingBackup",
    // Row quick actions — the same ops and modals the detail page uses.
    "payBilling",
    "sendBillingEmail",
    "getBillingIntegrations",
    "sendBillingIntegration",
    "restoreBilling",
  ]),
  ...billingFormOps(opts),
});

/**
 * The outstanding-totals header (`getOutstandingBillings`) plus the full
 * billings section, scoped to one recipient. This is what a business or
 * client detail page mounts as its billing block.
 */
export const billingsForRecipientOps = (): Record<string, OpConfig> => ({
  ...pickOps(billingsOpsCore, ["getOutstandingBillings"]),
  ...billingsSectionOps(),
});

/** The single-billing page: its own ops plus the shared form dependencies. */
export const billingDetailSectionOps = (): Record<string, OpConfig> => ({
  ...pickOps(billingsOpsCore, [
    "getBilling",
    "getBillingHistory",
    "updateBilling",
    "updateBillingNotes",
    "payBilling",
    "cancelBilling",
    "refundBilling",
    "markBillingFailed",
    "restoreBilling",
    "duplicateBilling",
    "sendBillingEmail",
    "getBillingIntegrations",
    "sendBillingIntegration",
    "deleteBilling",
  ]),
  ...billingFormOps({ recipientPicker: true }),
});
