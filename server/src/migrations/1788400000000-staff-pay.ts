import { MigrationInterface, QueryRunner } from "typeorm";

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
