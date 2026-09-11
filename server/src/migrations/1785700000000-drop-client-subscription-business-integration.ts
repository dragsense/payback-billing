import type { MigrationInterface, QueryRunner } from "typeorm";

/** Client subscriptions no longer bill through a business integration. */
export class DropClientSubscriptionBusinessIntegration1785700000000
  implements MigrationInterface
{
  name = "DropClientSubscriptionBusinessIntegration1785700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      DROP COLUMN IF EXISTS "businessIntegrationId"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "businessIntegrationId" uuid
    `);
  }
}
