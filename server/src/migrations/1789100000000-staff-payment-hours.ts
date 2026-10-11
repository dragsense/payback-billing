import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Hours on a staff payment, for staff paid by the hour (`staff.payType` =
 * 'hourly' — a new value of an existing varchar column, so `staff` itself
 * needs no change).
 *
 * Additive: every existing payment keeps `hours` null.
 */
export class StaffPaymentHours1789100000000 implements MigrationInterface {
  name = "StaffPaymentHours1789100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "staff_payments"
      ADD COLUMN IF NOT EXISTS "hours" numeric(10,2)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "staff_payments" DROP COLUMN IF EXISTS "hours"`,
    );
  }
}
