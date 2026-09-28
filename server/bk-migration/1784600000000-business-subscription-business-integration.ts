import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — which of the business's own integrations (FBR / PRA / none)
 * this business's own subscription billings (platform → business) submit
 * through. Picked by the platform owner at assignment time, same pattern as
 * `client_clientSubscriptions.businessIntegrationId`.
 */
export class BusinessSubscriptionBusinessIntegration1784600000000
  implements MigrationInterface
{
  name = "BusinessSubscriptionBusinessIntegration1784600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      ADD COLUMN IF NOT EXISTS "businessIntegrationId" uuid
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_subscriptions"
      DROP COLUMN IF EXISTS "businessIntegrationId"
    `);
  }
}
