import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `subscriptions.sendBillingsToFBR` decided the tax authority at the PLAN
 * level, but a business may file some clients under FBR and others under PRA
 * (or neither) — that choice now lives on the *assignment* row instead
 * (`business_subscriptions.businessIntegrationId` /
 * `client_clientSubscriptions.businessIntegrationId`, see the two migrations
 * that follow this one). Drops the now-unused plan-level flag.
 */
export class DropSubscriptionSendBillingsToFbr1784400000000
  implements MigrationInterface
{
  name = "DropSubscriptionSendBillingsToFbr1784400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "sendBillingsToFBR"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "sendBillingsToFBR" boolean NOT NULL DEFAULT false
    `);
  }
}
