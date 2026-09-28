import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — client subscription plans gain a trial period, same idea as
 * `subscriptions.trialPeriod` (business plans). Old Payback `clientSubscriptions`
 * never had this column; it is new for payback-billing.
 */
export class ClientSubscriptionPlanTrialPeriod1783600000000
  implements MigrationInterface
{
  name = "ClientSubscriptionPlanTrialPeriod1783600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "trialPeriod" integer
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
      DROP COLUMN IF EXISTS "trialPeriod"
    `);
  }
}
