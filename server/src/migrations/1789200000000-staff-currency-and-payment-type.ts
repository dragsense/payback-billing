import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * - `staff.currency` — the currency a staff member is paid in. Null follows the
 *   default currency in the business's settings, so existing staff are unchanged.
 * - `staff_payments.payType` — how the member was paid when the payment was
 *   recorded. Null on existing payments, which are read by what they carry.
 *
 * Additive: no existing row changes meaning.
 */
export class StaffCurrencyAndPaymentType1789200000000
  implements MigrationInterface
{
  name = "StaffCurrencyAndPaymentType1789200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "staff"
      ADD COLUMN IF NOT EXISTS "currency" character varying(3)
    `);
    await queryRunner.query(`
      ALTER TABLE "staff_payments"
      ADD COLUMN IF NOT EXISTS "payType" character varying(16)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "staff_payments" DROP COLUMN IF EXISTS "payType"`,
    );
    await queryRunner.query(
      `ALTER TABLE "staff" DROP COLUMN IF EXISTS "currency"`,
    );
  }
}
