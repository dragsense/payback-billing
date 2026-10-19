import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Each integration may also file with its authority's sandbox account:
 *
 *  - `business_integrations.testToken` — that account's token.
 *  - `billing_tax_filings.environment` — which account a filing row is for,
 *    so a billing has one row per authority per account. Existing rows were
 *    all filed live, so the column defaults to `PRODUCTION`.
 */
export class IntegrationTestAccount1792300000000 implements MigrationInterface {
  name = "IntegrationTestAccount1792300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "testToken" character varying(512)
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_tax_filings_environment_enum"
          AS ENUM('SANDBOX', 'PRODUCTION');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
      ADD COLUMN IF NOT EXISTS "environment" "public"."billing_tax_filings_environment_enum"
        NOT NULL DEFAULT 'PRODUCTION'
    `);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."uq_billing_tax_filings_billing_type"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_billing_tax_filings_billing_type_environment"
        ON "billing_tax_filings" ("billingId", "type", "environment")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "billing_tax_filings" WHERE "environment" = 'SANDBOX'`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."uq_billing_tax_filings_billing_type_environment"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_billing_tax_filings_billing_type"
        ON "billing_tax_filings" ("billingId", "type")
    `);
    await queryRunner.query(
      `ALTER TABLE "billing_tax_filings" DROP COLUMN IF EXISTS "environment"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_tax_filings_environment_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "business_integrations" DROP COLUMN IF EXISTS "testToken"`,
    );
  }
}
