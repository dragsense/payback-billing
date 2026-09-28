import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * DESTRUCTIVE — drops `clientSubscriptions.annualFee`. This column is live in
 * old Payback (clientSubscription-form, clientSubscription-card, billing
 * service all read/write it), so any existing production rows with a
 * non-null value lose that data on `up`. Explicitly requested; `down`
 * restores the column shape (nullable numeric(10,2) default 0) but not the
 * dropped values — verify against a restored production clone first.
 */
export class DropClientSubscriptionPlanAnnualFee1783800000000
  implements MigrationInterface
{
  name = "DropClientSubscriptionPlanAnnualFee1783800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
      DROP COLUMN IF EXISTS "annualFee"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "annualFee" numeric(10,2) DEFAULT '0'
    `);
  }
}
