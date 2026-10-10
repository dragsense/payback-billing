import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `subscriptions.settings` — free-form plan settings, as client subscription
 * plans already have. Its first key is `integrationTypes`: the tax authorities
 * the plan's invoices are filed with.
 *
 * Nullable and additive: existing plans are left as they are, and a plan with
 * no settings files nowhere.
 */
export class SubscriptionSettings1788100000000 implements MigrationInterface {
  name = "SubscriptionSettings1788100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "settings" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "settings"
    `);
  }
}
