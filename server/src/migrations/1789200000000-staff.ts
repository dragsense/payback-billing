import type { MigrationInterface, QueryRunner } from "typeorm";

const WIDE_AMOUNT_COLUMNS: [table: string, column: string, narrow: string][] = [
  ["subscriptions", "price", "numeric(10,2)"],
  ["subscriptions", "integrationFee", "numeric(10,2)"],
  ["clientSubscriptions", "price", "numeric(10,2)"],
  ["clientSubscriptions", "calculatedPrice", "numeric(10,2)"],
  ["clientSubscriptions", "signupFee", "numeric(10,2)"],
  ["clientSubscriptions", "cancellationFee", "numeric(10,2)"],
  ["staff", "salary", "numeric(12,2)"],
  ["staff_payments", "amount", "numeric(12,2)"],
  ["staff_payments", "totalAmount", "numeric(12,2)"],
];

class WidenStaffAndSubscriptionAmounts implements MigrationInterface {
  name = "WidenStaffAndSubscriptionAmounts";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of WIDE_AMOUNT_COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE numeric(20,2)`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column, narrow] of [...WIDE_AMOUNT_COLUMNS].reverse()) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE ${narrow}`,
      );
    }
  }
}

/**
 * How staff are paid, and what they have been paid.
 *
 * - `staff.payType` / `staff.salary` — a fixed monthly salary, or on demand
 *   (per job) with `salary` as the usual rate. Defaults to **fixed** with a
 *   salary of 0, so existing staff simply have nothing set yet.
 * - `staff_payments` — money handed to a staff member. One row per payment,
 *   never capped against the salary.
 *
 * Additive: no existing row changes meaning.
 */
export class StaffPay1788400000000 implements MigrationInterface {
  name = "StaffPay1788400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "staff"
      ADD COLUMN IF NOT EXISTS "payType" character varying(16) NOT NULL DEFAULT 'fixed'
    `);
    await queryRunner.query(`
      ALTER TABLE "staff"
      ADD COLUMN IF NOT EXISTS "salary" numeric(12,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_staff_payType" ON "staff" ("payType")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "staff_payments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "staffId" uuid NOT NULL,
        "paymentDate" date NOT NULL,
        "totalAmount" numeric(12,2),
        "amount" numeric(12,2) NOT NULL DEFAULT 0,
        "notes" text,
        CONSTRAINT "PK_staff_payments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_staff_payments_staff" FOREIGN KEY ("staffId")
          REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_staff_payments_tenantId" ON "staff_payments" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_staff_payments_staffId" ON "staff_payments" ("staffId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_staff_payments_paymentDate" ON "staff_payments" ("paymentDate")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "staff_payments"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_staff_payType"`);
    await queryRunner.query(`ALTER TABLE "staff" DROP COLUMN IF EXISTS "salary"`);
    await queryRunner.query(`ALTER TABLE "staff" DROP COLUMN IF EXISTS "payType"`);
  }
}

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

export class StaffAndPaymentAmounts1789200000000
  implements MigrationInterface
{
  name = "StaffAndPaymentAmounts1789200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new StaffPay1788400000000().up(queryRunner);
    await new WidenStaffAndSubscriptionAmounts().up(queryRunner);
    await new StaffPaymentHours1789100000000().up(queryRunner);
    await new StaffCurrencyAndPaymentType1789200000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new StaffCurrencyAndPaymentType1789200000000().down(queryRunner);
    await new StaffPaymentHours1789100000000().down(queryRunner);
    await new WidenStaffAndSubscriptionAmounts().down(queryRunner);
    await new StaffPay1788400000000().down(queryRunner);
  }
}
