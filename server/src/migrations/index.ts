import type { MigrationInterface } from "typeorm";
import { Initial1777750285459 } from "./1777750285459-initial";
import { Companies1787100000000 } from "./1787100000000-companies";
import { BusinessIntegrations1787200000000 } from "./1787200000000-business-integrations";
import { BillingsCompanyAndLineItems1787300000000 } from "./1787300000000-billings-company-and-line-items";
import { Subscriptions1787400000000 } from "./1787400000000-subscriptions";
import { ProductsAndInventory1787500000000 } from "./1787500000000-products-and-inventory";
import { Lookups1787600000000 } from "./1787600000000-lookups";
import { Platform1787700000000 } from "./1787700000000-platform";
import { BusinessDomain1787800000000 } from "./1787800000000-business-domain";
import { BusinessPermissions1787900000000 } from "./1787900000000-business-permissions";
import { BusinessIntegrationPosId1788000000000 } from "./1788000000000-business-integration-pos-id";
import { SubscriptionSettings1788100000000 } from "./1788100000000-subscription-settings";
import { AdminEmailTenantSuffix1788200000000 } from "./1788200000000-admin-email-tenant-suffix";
import { PortalAccess1788300000000 } from "./1788300000000-portal-access";
import { StaffPay1788400000000 } from "./1788400000000-staff-pay";
import { InventoryFoundation1788500000000 } from "./1788500000000-inventory-foundation";
import { SalesStock1788600000000 } from "./1788600000000-sales-stock";
import { WideAmounts1788700000000 } from "./1788700000000-wide-amounts";
import { ProductCategory1788800000000 } from "./1788800000000-product-category";
import { GoodsReceiptsAndPurchaseInvoices1788900000000 } from "./1788900000000-goods-receipts-and-purchase-invoices";
import { SupplierPayments1789000000000 } from "./1789000000000-supplier-payments";
import { StaffPaymentHours1789100000000 } from "./1789100000000-staff-payment-hours";
import { StaffCurrencyAndPaymentType1789200000000 } from "./1789200000000-staff-currency-and-payment-type";
import { OrdersReturnsTransfersCounts1789300000000 } from "./1789300000000-orders-returns-transfers-counts";
import { PurchasingCurrency1789400000000 } from "./1789400000000-purchasing-currency";
import { ClientTypeAndReportExports1789600000000 } from "./1789600000000-client-type-and-report-exports";
import { SalesDocuments1789700000000 } from "./1789700000000-sales-documents";
import { PurchaseTaxes1789900000000 } from "./1789900000000-purchase-taxes";
import { CashAccounts1790100000000 } from "./1790100000000-cash-accounts";
import { DataImports1790200000000 } from "./1790200000000-data-imports";
import { Backups1790300000000 } from "./1790300000000-backups";
import { ProductCategories1790400000000 } from "./1790400000000-product-categories";
import { ProductCategoryRelation1790500000000 } from "./1790500000000-product-category-relation";

/**
 * `Initial1777750285459` is Payback's squashed initial, copied byte for byte and
 * **never edited**. Every existing database — production included — already has
 * that row in its `migrations` table, so it is skipped there and only ever runs
 * on a fresh one. Nothing from this codebase belongs in it.
 *
 * Everything this project adds is in the migrations after it, grouped by context
 * rather than squashed into one file. They are what actually run against the
 * restored production database, in this order:
 *
 *  1. `companies`        — `company_information` renamed, links moved to the
 *                          owning rows (`clients.companyId`, `business_company`)
 *  2. `business-integrations` — per-authority filing; reads the company columns
 *                          migration 1 deliberately left in place, then drops them
 *  3. `billings-…`       — billings name a company, line items name an authority
 *  4. `subscriptions`    — trials, assignment status, integration entitlement
 *  5. `products-…`       — stock, purchases, the movement ledger
 *  6. `lookups`          — the filing catalogues
 *  7. `platform`         — email unique per tenant, API keys, device tokens
 *  8. `business-domain`  — `subdomain` → `domain` (a label *or* a whole domain),
 *                          plus the plan flag that entitles a business to one
 *  9. `business-permissions` — which catalog permissions businesses are offered
 * 10. `business-integration-pos-id` — the POS registration number PRA files under
 * 11. `subscription-settings` — a plan's own settings, first of them where its
 *                          invoices are filed
 * 12. `admin-email-tenant-suffix` — business admins lose the `_<tenantId>`
 *                          Payback appended to their email
 * 13. `portal-access`    — per-person portal rights for staff and clients
 * 14. `staff-pay`        — how staff are paid, and the payments made to them
 *
 * The order matters: 1 and 2 hand data to each other, and 3 reads the client and
 * business links that 1 creates. Each carries its own data migration, and each is
 * a no-op on a fresh database where there are no rows to move.
 *
 * The 52 incremental migrations this project used to have are archived in
 * `server/bk-migration/`, outside `tsconfig.json`'s `include` so they never
 * compile. They were written against Payback's *pre-squash* initial and cannot be
 * replayed on top of the squashed one.
 */
export const migrations: (new () => MigrationInterface)[] = [
  Initial1777750285459,
  Companies1787100000000,
  BusinessIntegrations1787200000000,
  BillingsCompanyAndLineItems1787300000000,
  Subscriptions1787400000000,
  ProductsAndInventory1787500000000,
  Lookups1787600000000,
  Platform1787700000000,
  BusinessDomain1787800000000,
  BusinessPermissions1787900000000,
  BusinessIntegrationPosId1788000000000,
  SubscriptionSettings1788100000000,
  AdminEmailTenantSuffix1788200000000,
  PortalAccess1788300000000,
  StaffPay1788400000000,
  InventoryFoundation1788500000000,
  SalesStock1788600000000,
  WideAmounts1788700000000,
  ProductCategory1788800000000,
  GoodsReceiptsAndPurchaseInvoices1788900000000,
  SupplierPayments1789000000000,
  StaffPaymentHours1789100000000,
  StaffCurrencyAndPaymentType1789200000000,
  OrdersReturnsTransfersCounts1789300000000,
  PurchasingCurrency1789400000000,
  ClientTypeAndReportExports1789600000000,
  SalesDocuments1789700000000,
  PurchaseTaxes1789900000000,
  CashAccounts1790100000000,
  DataImports1790200000000,
  Backups1790300000000,
  ProductCategories1790400000000,
  ProductCategoryRelation1790500000000,
];
