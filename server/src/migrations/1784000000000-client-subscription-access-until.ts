import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — same delta as `1783900000000-business-subscription-access-until`,
 * applied to the client-subscription assignment table.
 */
export class ClientSubscriptionAccessUntil1784000000000
  implements MigrationInterface
{
  name = "ClientSubscriptionAccessUntil1784000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "accessUntil" TIMESTAMPTZ
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_clientSubscriptions"
      DROP COLUMN IF EXISTS "accessUntil"
    `);
  }
}
