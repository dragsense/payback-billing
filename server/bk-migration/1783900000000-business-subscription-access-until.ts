import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — tracks the paid-through date so a cancelled subscription keeps
 * access until the period already paid for ends. Suspend/expire set this to
 * now (immediate cutoff); cancel leaves it untouched.
 */
export class BusinessSubscriptionAccessUntil1783900000000
  implements MigrationInterface
{
  name = "BusinessSubscriptionAccessUntil1783900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      ADD COLUMN IF NOT EXISTS "accessUntil" TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      DROP COLUMN IF EXISTS "accessUntil"
    `);
  }
}
