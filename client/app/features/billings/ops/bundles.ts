import { pickOps, type OpConfig } from "~/ops";
// Direct core imports — cores are pure, so reaching one through its deep path
// keeps feature barrels from importing each other (billings. forms need
// company ops for the recipient picker).
import { companyOpsCore } from "~/features/company/ops/core";
import { filesOpsCore } from "~/features/files/ops/core";
import { taxLookupPickerOps } from "~/features/lookups/ops/bundles";
import { productPickerOps } from "~/features/products/ops/bundles";
import { billingsOpsCore } from "./core";

type BillingFormOptions = {
  /**
   * Include the recipient picker (`listCompanies`). Pages that already fix the
   * recipient — a business or a client detail page — leave it out.
   */
  recipientPicker?: boolean;
};

/**
 * Everything the shared billing form and its modals read, wherever they are
 * mounted: tax selects, company-profile options and payment-proof uploads.
 *
 * Hosts pick this bundle instead of reaching into lookups / files / company
 * themselves — those ops are dependencies of billings' own UI, not of the page.
 */
export const billingFormOps = (
  opts: BillingFormOptions = {},
): Record<string, OpConfig> => ({
  // Billing form: the invoice-tax catalogue pickers.
  ...taxLookupPickerOps(),
  // Billing form: the product a line item sells.
  ...productPickerOps(),
  // Pay modal: payment proof images.
  ...pickOps(filesOpsCore, ["uploadFile"]),
  ...(opts.recipientPicker
    ? pickOps(companyOpsCore, ["listCompanies"])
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
    "importBillingsGeneral",
    // The backup dialog.
    "createBillingBackup",
    // Row actions — every action the detail page offers, same ops and modals.
    "updateBilling",
    "updateBillingGeneralInfo",
    "updateBillingTaxAmounts",
    "updateBillingLineItems",
    "updateBillingInvoiceSettings",
    "updateBillingNotes",
    "payBilling",
    "cancelBilling",
    "refundBilling",
    "markBillingFailed",
    "duplicateBilling",
    "deleteBilling",
    "sendBillingEmail",
    "getBillingHistory",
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
    "updateBillingGeneralInfo",
    "updateBillingTaxAmounts",
    "updateBillingLineItems",
    "updateBillingInvoiceSettings",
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
