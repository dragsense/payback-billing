import type { MigrationInterface } from "typeorm";
import { Initial1777750285459 } from "./1777750285459-initial";
import { CompaniesBillings1788000000000 } from "./1788000000000-companies-billings";
import { SubscriptionsAndSettings1788100000000 } from "./1788100000000-subscriptions";
import { PlatformAccess1788300000000 } from "./1788300000000-platform-access";
import { StaffAndPaymentAmounts1789200000000 } from "./1789200000000-staff";
import { Reporting1789600000000 } from "./1789600000000-reporting";
import { DataImports1790200000000 } from "./1790200000000-data-imports";
import { Backups1790300000000 } from "./1790300000000-backups";
import { ProductsInventory1790500000000 } from "./1790500000000-products-inventory";
import { PurchasingSuppliers1790800000000 } from "./1790800000000-purchasing-suppliers";
import { SalesPayments1790900000000 } from "./1790900000000-sales-payments";
import { PlatformBusiness1791000000000 } from "./1791000000000-platform-business";
import { BusinessSettings1791100000000 } from "./1791100000000-business-settings";

/**
 * `Initial1777750285459` is Payback's squashed initial, copied byte for byte and
 * **never edited**. Every existing database — production included — already has
 * that row in its `migrations` table, so it is skipped there and only ever runs
 * on a fresh one. Nothing from this codebase belongs in it.
 *
 * Everything this project adds is consolidated by feature after it. Each
 * feature migration executes its operations in their original dependency order.
 */
export const migrations: (new () => MigrationInterface)[] = [
  Initial1777750285459,
  CompaniesBillings1788000000000,
  SubscriptionsAndSettings1788100000000,
  PlatformAccess1788300000000,
  StaffAndPaymentAmounts1789200000000,
  Reporting1789600000000,
  DataImports1790200000000,
  Backups1790300000000,
  ProductsInventory1790500000000,
  PurchasingSuppliers1790800000000,
  SalesPayments1790900000000,
  PlatformBusiness1791000000000,
  BusinessSettings1791100000000,
];
