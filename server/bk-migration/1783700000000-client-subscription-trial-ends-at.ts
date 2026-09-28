import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — same delta as `1783500000000-business-subscription-trial-ends-at`,
 * applied to the client-subscription assignment table.
 */
export class ClientSubscriptionTrialEndsAt1783700000000
  implements MigrationInterface
{
  name = "ClientSubscriptionTrialEndsAt1783700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      DROP COLUMN IF EXISTS "trialEndsAt"
    `);
  }
}
