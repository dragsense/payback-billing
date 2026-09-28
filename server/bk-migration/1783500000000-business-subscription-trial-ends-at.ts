import { MigrationInterface, QueryRunner } from "typeorm";

export class BusinessSubscriptionTrialEndsAt1783500000000
  implements MigrationInterface
{
  name = "BusinessSubscriptionTrialEndsAt1783500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      DROP COLUMN IF EXISTS "trialEndsAt"
    `);
  }
}
