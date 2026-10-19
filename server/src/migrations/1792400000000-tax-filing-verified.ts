import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A filing can be verified with its authority (checked, not posted). The flag
 * lives on the filing row, and the history gets the two verify outcomes.
 * New column and enum values only — nothing existing is moved.
 */
export class TaxFilingVerified1792400000000 implements MigrationInterface {
  name = "TaxFilingVerified1792400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_tax_filings"
      ADD COLUMN IF NOT EXISTS "verified" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(
      `ALTER TYPE "public"."billing_history_action_enum" ADD VALUE IF NOT EXISTS 'TAX_VERIFIED'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."billing_history_action_enum" ADD VALUE IF NOT EXISTS 'TAX_VERIFY_FAILED'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Postgres cannot drop enum values; the two history actions stay.
    await queryRunner.query(
      `ALTER TABLE "billing_tax_filings" DROP COLUMN IF EXISTS "verified"`,
    );
  }
}
