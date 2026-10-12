import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The taxes a supplier's invoice can carry besides sales tax and further tax:
 * extra tax and federal excise duty, and — where the business is a
 * withholding agent — the part of the sales tax it keeps back from the
 * supplier to deposit itself.
 *
 * Defaulted columns on the purchase invoice and on its input tax record. An
 * invoice saved before this has none of them, which is what zero says.
 */
export class PurchaseTaxes1789900000000 implements MigrationInterface {
  name = "PurchaseTaxes1789900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchases"
        ADD COLUMN IF NOT EXISTS "extraTaxRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "extraTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldAmount" numeric(20,2) NOT NULL DEFAULT '0'
    `);
    await queryRunner.query(`
      ALTER TABLE "input_tax_records"
        ADD COLUMN IF NOT EXISTS "extraTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldAmount" numeric(20,2) NOT NULL DEFAULT '0'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "input_tax_records"
        DROP COLUMN IF EXISTS "salesTaxWithheldAmount",
        DROP COLUMN IF EXISTS "fedAmount",
        DROP COLUMN IF EXISTS "extraTaxAmount"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases"
        DROP COLUMN IF EXISTS "salesTaxWithheldAmount",
        DROP COLUMN IF EXISTS "salesTaxWithheldRate",
        DROP COLUMN IF EXISTS "fedAmount",
        DROP COLUMN IF EXISTS "fedRate",
        DROP COLUMN IF EXISTS "extraTaxAmount",
        DROP COLUMN IF EXISTS "extraTaxRate"
    `);
  }
}
