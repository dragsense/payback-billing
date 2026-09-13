import type { MigrationInterface, QueryRunner } from "typeorm";

const ENUM_TYPES = [
  "subscriptions_billingcurrency_enum",
  "clientSubscriptions_billingcurrency_enum",
  "billings_billingcurrency_enum",
];

const NEW_CURRENCIES = [
  "EUR", "GBP", "SAR", "QAR", "KWD", "OMR", "BHD",
  "CAD", "AUD", "CNY", "INR", "TRY", "MYR", "SGD",
];

/** Adds the currencies `ESubscriptionBillingCurrency` gained beyond USD/AED/PKR. */
export class BillingCurrenciesExpanded1786300000000 implements MigrationInterface {
  name = "BillingCurrenciesExpanded1786300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const type of ENUM_TYPES) {
      for (const currency of NEW_CURRENCIES) {
        await queryRunner.query(
          `ALTER TYPE "public"."${type}" ADD VALUE IF NOT EXISTS '${currency}'`,
        );
      }
    }
  }

  public async down(): Promise<void> {
    // Postgres cannot drop enum values; the extra values are harmless.
  }
}
