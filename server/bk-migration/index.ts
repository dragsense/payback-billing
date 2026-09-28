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
import { InvoiceFormatUpdates1782600000000 } from "./1782600000000-invoice-format-updates";
import { BillingInvoiceSettings1782700000000 } from "./1782700000000-billing-invoice-settings";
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
import { BusinessIntegrationLogoAndNotes1784700000000 } from "./1784700000000-business-integration-logo-and-notes";
import { UsersEmailUniquePerLevel1784800000000 } from "./1784800000000-users-email-unique-per-level";
import { BillingHistory1784900000000 } from "./1784900000000-billing-history";
import { BillingCollectedBy1785000000000 } from "./1785000000000-billing-collected-by";
import { AuthApiKeys1785100000000 } from "./1785100000000-auth-api-keys";
import { BusinessSubscriptionsUniquePerBusiness1785200000000 } from "./1785200000000-business-subscriptions-unique-per-business";
import { BillingBackups1785300000000 } from "./1785300000000-billing-backups";
import { SaleTypesTable1785400000000 } from "./1785400000000-sale-types-table";
import { CompanyInformationIntegrationProfiles1785500000000 } from "./1785500000000-company-information-integration-profiles";
import { SubscriptionIntegrationTypes1785600000000 } from "./1785600000000-subscription-integration-types";
import { DropClientSubscriptionBusinessIntegration1785700000000 } from "./1785700000000-drop-client-subscription-business-integration";
import { DropClientPlanAccessHours1785800000000 } from "./1785800000000-drop-client-plan-access-hours";
import { SubscriptionAssignmentStatus1785900000000 } from "./1785900000000-subscription-assignment-status";
import { DropBusinessSubscriptionBusinessIntegration1786000000000 } from "./1786000000000-drop-business-subscription-business-integration";
import { BillingLineItemIsTaxable1786100000000 } from "./1786100000000-billing-line-item-is-taxable";
import { BillingHistoryStatusColumns1786200000000 } from "./1786200000000-billing-history-status-columns";
import { BillingCurrenciesExpanded1786300000000 } from "./1786300000000-billing-currencies-expanded";
import { BillingBackupFilters1786400000000 } from "./1786400000000-billing-backup-filters";
import { DropBillingIsCashable1786500000000 } from "./1786500000000-drop-billing-is-cashable";
import { UsersEmailUniquePerTenant1786600000000 } from "./1786600000000-users-email-unique-per-tenant";
import { CompaniesTable1786700000000 } from "./1786700000000-companies-table";
import { MigrateBusinessIntegrationCompanies1786800000000 } from "./1786800000000-migrate-business-integration-companies";
import { BillingsCompanyId1786900000000 } from "./1786900000000-billings-company-id";
import { CompanyInformationDropLinks1787000000000 } from "./1787000000000-company-information-drop-links";

/**
 * Every migration, in run order. Read by `src/database/data-source.ts`
 * (also bundled as `dist/data-source.js` for built images). The app itself
 * never migrates — run them explicitly: locally `pnpm migrate`, on a deploy
 * the deploy's migrate option. Add new migrations here.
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
  InvoiceFormatUpdates1782600000000,
  BillingInvoiceSettings1782700000000,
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
  BusinessIntegrationLogoAndNotes1784700000000,
  UsersEmailUniquePerLevel1784800000000,
  BillingHistory1784900000000,
  BillingCollectedBy1785000000000,
  AuthApiKeys1785100000000,
  BusinessSubscriptionsUniquePerBusiness1785200000000,
  BillingBackups1785300000000,
  SaleTypesTable1785400000000,
  CompanyInformationIntegrationProfiles1785500000000,
  SubscriptionIntegrationTypes1785600000000,
  DropClientSubscriptionBusinessIntegration1785700000000,
  DropClientPlanAccessHours1785800000000,
  SubscriptionAssignmentStatus1785900000000,
  DropBusinessSubscriptionBusinessIntegration1786000000000,
  BillingLineItemIsTaxable1786100000000,
  BillingHistoryStatusColumns1786200000000,
  BillingCurrenciesExpanded1786300000000,
  BillingBackupFilters1786400000000,
  DropBillingIsCashable1786500000000,
  UsersEmailUniquePerTenant1786600000000,
  // Order is forced: companies + its backfill, then the integration profiles
  // move into it, then billings point at it, then the old links come off
  // company_information (the backfills above read them).
  CompaniesTable1786700000000,
  MigrateBusinessIntegrationCompanies1786800000000,
  BillingsCompanyId1786900000000,
  CompanyInformationDropLinks1787000000000,
];
