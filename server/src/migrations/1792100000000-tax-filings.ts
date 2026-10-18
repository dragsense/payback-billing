import type { MigrationInterface, QueryRunner } from "typeorm";

const CURRENCIES = [
  "USD", "AED", "PKR", "EUR", "GBP", "SAR", "QAR", "KWD", "OMR", "BHD", "CAD",
  "AUD", "CNY",
];

/**
 * Each tax authority is filed in its own currency, at a rate fixed per billing.
 *
 *  - `business_integrations.currency`: new integrations default to USD; every
 *    existing one filed in PKR, so they are set to PKR.
 *  - `billing_integration_statuses` becomes `billing_tax_filings` (the row is
 *    now the whole filing: rate, currency, status, numbers), gaining
 *    `currency` and `conversionRate`. `status` becomes nullable — a filing is
 *    written with its rate when the billing is created, before any attempt.
 *  - Existing filings were all made in PKR at the billing's own rate, so they
 *    take PKR and `billings.conversionRate` (null for a PKR billing).
 *
 * `billings.conversionRate` itself stays: it is the commercial invoice's rate.
 * It gains `conversionCurrency`, what it converts into — the default currency
 * at the time, so changing the default later leaves old rates right. Every
 * existing rate was to PKR.
 */
export class TaxFilings1792100000000 implements MigrationInterface {
  name = "TaxFilings1792100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."business_integrations_currency_enum"
          AS ENUM(${CURRENCIES.map((c) => `'${c}'`).join(", ")});
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "currency"
        "public"."business_integrations_currency_enum" NOT NULL DEFAULT 'USD'
    `);
    await queryRunner.query(
      `UPDATE "business_integrations" SET "currency" = 'PKR'`,
    );

    await queryRunner.query(
      `ALTER TABLE "billing_integration_statuses" RENAME TO "billing_tax_filings"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."billing_integration_statuses_status_enum" RENAME TO "billing_tax_filings_status_enum"`,
    );
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        RENAME CONSTRAINT "PK_billing_integration_statuses" TO "PK_billing_tax_filings"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        RENAME CONSTRAINT "FK_billing_integration_statuses_billingId" TO "FK_billing_tax_filings_billingId"
    `);
    await queryRunner.query(
      `ALTER INDEX "uq_billing_integration_statuses_billing_type" RENAME TO "uq_billing_tax_filings_billing_type"`,
    );
    await queryRunner.query(
      `ALTER INDEX "idx_billing_integration_statuses_tenantId" RENAME TO "idx_billing_tax_filings_tenantId"`,
    );

    await queryRunner.query(
      `ALTER TABLE "billing_tax_filings" ALTER COLUMN "status" DROP NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        ADD COLUMN IF NOT EXISTS "currency" "public"."business_integrations_currency_enum",
        ADD COLUMN IF NOT EXISTS "conversionRate" numeric(18,6)
    `);
    await queryRunner.query(`
      UPDATE "billing_tax_filings" f
      SET "currency" = 'PKR',
          "conversionRate" = CASE
            WHEN b."billingCurrency"::text = 'PKR' THEN NULL
            ELSE b."conversionRate"
          END
      FROM "billings" b
      WHERE b."id" = f."billingId"
    `);

    await queryRunner.query(`
      ALTER TABLE "billings"
      ADD COLUMN IF NOT EXISTS "conversionCurrency" "public"."billings_billingcurrency_enum"
    `);
    await queryRunner.query(`
      UPDATE "billings" SET "conversionCurrency" = 'PKR'
      WHERE "conversionRate" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "billings" DROP COLUMN IF EXISTS "conversionCurrency"`,
    );
    // Filings written before any attempt have no status to fall back to.
    await queryRunner.query(
      `DELETE FROM "billing_tax_filings" WHERE "status" IS NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        DROP COLUMN IF EXISTS "conversionRate",
        DROP COLUMN IF EXISTS "currency"
    `);
    await queryRunner.query(
      `ALTER TABLE "billing_tax_filings" ALTER COLUMN "status" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER INDEX "idx_billing_tax_filings_tenantId" RENAME TO "idx_billing_integration_statuses_tenantId"`,
    );
    await queryRunner.query(
      `ALTER INDEX "uq_billing_tax_filings_billing_type" RENAME TO "uq_billing_integration_statuses_billing_type"`,
    );
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        RENAME CONSTRAINT "FK_billing_tax_filings_billingId" TO "FK_billing_integration_statuses_billingId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
        RENAME CONSTRAINT "PK_billing_tax_filings" TO "PK_billing_integration_statuses"
    `);
    await queryRunner.query(
      `ALTER TYPE "public"."billing_tax_filings_status_enum" RENAME TO "billing_integration_statuses_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billing_tax_filings" RENAME TO "billing_integration_statuses"`,
    );

    await queryRunner.query(
      `ALTER TABLE "business_integrations" DROP COLUMN IF EXISTS "currency"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."business_integrations_currency_enum"`,
    );
  }
}
