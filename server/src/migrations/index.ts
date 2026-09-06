import type { MigrationInterface } from "typeorm";
import { Initial1777750285459 } from "./1777750285459-initial";
import { SubscriptionsAddSendBillingsToFBR1778081856369 } from "./1778081856369-subscriptions_addSendBillingsToFBR";
import { AddCompanyBanknotesAndFbrTaxable1778352113301 } from "./1778352113301-add-company-banknotes-and-fbr-taxable";
import { BillingFbinvoices1778392824075 } from "./1778392824075-billing-fbinvoices";
import { BillingPaidAmount1778396029521 } from "./1778396029521-billing-paidAmount";
import { ThemeSecondaryColor1778408293368 } from "./1778408293368-theme-secondary-color";
import { CompanyCountry1778692921930 } from "./1778692921930-company-country";
import { UpdateUnitPricePrecision1782228732489 } from "./1782228732489-update-unit-price-precision";
import { BillingBedTax1782500000000 } from "./1782500000000-billing-bedTax";
import { BusinessIncludeExcludeFeatures1783000000000 } from "./1783000000000-business-include-exclude-features";
import { LookupsCatalogTables1783100000000 } from "./1783100000000-lookups-catalog-tables";
import { DropPaymentAndAiProcessors1783200000000 } from "./1783200000000-drop-payment-and-ai-processors";
import { IntegrationsAndDropAiFbrColumns1783300000000 } from "./1783300000000-integrations-and-drop-ai-fbr-columns";
import { DropCompanySellerNtn1783400000000 } from "./1783400000000-drop-company-seller-ntn";
import { BusinessSubscriptionTrialEndsAt1783500000000 } from "./1783500000000-business-subscription-trial-ends-at";
import { ClientSubscriptionPlanTrialPeriod1783600000000 } from "./1783600000000-client-subscription-plan-trial-period";
import { ClientSubscriptionTrialEndsAt1783700000000 } from "./1783700000000-client-subscription-trial-ends-at";
import { DropClientSubscriptionPlanAnnualFee1783800000000 } from "./1783800000000-drop-client-subscription-plan-annual-fee";
import { BusinessSubscriptionAccessUntil1783900000000 } from "./1783900000000-business-subscription-access-until";
import { ClientSubscriptionAccessUntil1784000000000 } from "./1784000000000-client-subscription-access-until";
import { BillingLineItemTaxAuthority1784100000000 } from "./1784100000000-billing-line-item-tax-authority";
import { InventoryTables1784200000000 } from "./1784200000000-inventory-tables";
import { BusinessIntegrationCompanyFields1784300000000 } from "./1784300000000-business-integration-company-fields";
import { DropSubscriptionSendBillingsToFbr1784400000000 } from "./1784400000000-drop-subscription-send-billings-to-fbr";
import { ClientSubscriptionBusinessIntegration1784500000000 } from "./1784500000000-client-subscription-business-integration";
import { BusinessSubscriptionBusinessIntegration1784600000000 } from "./1784600000000-business-subscription-business-integration";

/**
 * Explicit list (not a filesystem glob) so webpack bundles these into
 * dist/main.js — the production image ships no `src`, so a `__dirname`
 * glob resolves to nothing there.
 */
export const migrations: Array<new () => MigrationInterface> = [
  Initial1777750285459,
  SubscriptionsAddSendBillingsToFBR1778081856369,
  AddCompanyBanknotesAndFbrTaxable1778352113301,
  BillingFbinvoices1778392824075,
  BillingPaidAmount1778396029521,
  ThemeSecondaryColor1778408293368,
  CompanyCountry1778692921930,
  UpdateUnitPricePrecision1782228732489,
  BillingBedTax1782500000000,
  BusinessIncludeExcludeFeatures1783000000000,
  LookupsCatalogTables1783100000000,
  DropPaymentAndAiProcessors1783200000000,
  IntegrationsAndDropAiFbrColumns1783300000000,
  DropCompanySellerNtn1783400000000,
  BusinessSubscriptionTrialEndsAt1783500000000,
  ClientSubscriptionPlanTrialPeriod1783600000000,
  ClientSubscriptionTrialEndsAt1783700000000,
  DropClientSubscriptionPlanAnnualFee1783800000000,
  BusinessSubscriptionAccessUntil1783900000000,
  ClientSubscriptionAccessUntil1784000000000,
  BillingLineItemTaxAuthority1784100000000,
  InventoryTables1784200000000,
  BusinessIntegrationCompanyFields1784300000000,
  DropSubscriptionSendBillingsToFbr1784400000000,
  ClientSubscriptionBusinessIntegration1784500000000,
  BusinessSubscriptionBusinessIntegration1784600000000,
];
