import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Purchasing documents say what currency they are in, the way a billing does:
 * a currency, and its rate to PKR when it is not PKR.
 *
 * Two nullable-or-defaulted columns on four tables, and the currency of a
 * supplier's opening balance. Rows written before this were all entered as
 * plain amounts, so they take the default.
 */
export class PurchasingCurrency1789400000000 implements MigrationInterface {
  name = "PurchasingCurrency1789400000000";

  private readonly tables = [
    "purchase_orders",
    "purchases",
    "purchase_returns",
    "supplier_payments",
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of this.tables) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "currency" character varying(3) NOT NULL DEFAULT 'PKR'
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "conversionRate" numeric(18,6)
      `);
    }
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        ADD COLUMN IF NOT EXISTS "openingBalanceCurrency" character varying(3) NOT NULL DEFAULT 'PKR'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers" DROP COLUMN IF EXISTS "openingBalanceCurrency"
    `);
    for (const table of this.tables) {
      await queryRunner.query(`
        ALTER TABLE "${table}" DROP COLUMN IF EXISTS "conversionRate"
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}" DROP COLUMN IF EXISTS "currency"
      `);
    }
  }
}
