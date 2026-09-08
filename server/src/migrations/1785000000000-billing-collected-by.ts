import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — records which staff user recorded a payment (`pay()`), so
 * "collected amount" can be reported per staff member. No FK constraint:
 * mirrors `recipientUserId`'s plain nullable uuid, not a relation the ORM
 * needs to cascade.
 */
export class BillingCollectedBy1785000000000 implements MigrationInterface {
  name = "BillingCollectedBy1785000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings"
      ADD COLUMN IF NOT EXISTS "collectedByUserId" uuid
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings"
      DROP COLUMN IF EXISTS "collectedByUserId"
    `);
  }
}
