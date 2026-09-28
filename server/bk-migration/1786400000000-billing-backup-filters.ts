import type { MigrationInterface, QueryRunner } from "typeorm";

/** Billing filters a backup was created with (status, type, currency, date ranges). */
export class BillingBackupFilters1786400000000 implements MigrationInterface {
  name = "BillingBackupFilters1786400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_backups"
      ADD COLUMN IF NOT EXISTS "filters" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_backups"
      DROP COLUMN IF EXISTS "filters"
    `);
  }
}
