import type { MigrationInterface, QueryRunner } from "typeorm";

/** Business subscriptions no longer point at a business integration. */
export class DropBusinessSubscriptionBusinessIntegration1786000000000
  implements MigrationInterface
{
  name = "DropBusinessSubscriptionBusinessIntegration1786000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      DROP COLUMN IF EXISTS "businessIntegrationId"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      ADD COLUMN IF NOT EXISTS "businessIntegrationId" uuid
    `);
  }
}
