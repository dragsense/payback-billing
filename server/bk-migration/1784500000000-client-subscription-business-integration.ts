import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — which of the business's integrations (FBR / PRA / none) this
 * client's subscription billings submit through. Chosen at assignment time
 * rather than fixed on the plan, since one business may file different
 * clients under different tax authorities.
 */
export class ClientSubscriptionBusinessIntegration1784500000000
  implements MigrationInterface
{
  name = "ClientSubscriptionBusinessIntegration1784500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "businessIntegrationId" uuid
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      DROP COLUMN IF EXISTS "businessIntegrationId"
    `);
  }
}
