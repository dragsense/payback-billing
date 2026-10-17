import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A credit note's own status — open, partly used or used — kept apart from
 * `status`, so a return no longer reads as an invoice waiting to be paid.
 * Existing credit notes get theirs from what is already used of them: paid
 * back (`paidAmount`) or set against an invoice (`creditAppliedAmount`).
 */
export class CreditNoteStatus1791600000000 implements MigrationInterface {
  name = "CreditNoteStatus1791600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."billings_creditstatus_enum" AS ENUM('OPEN', 'PARTIALLY_USED', 'USED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" ADD "creditStatus" "public"."billings_creditstatus_enum"`,
    );
    await queryRunner.query(
      `UPDATE "billings" SET "creditStatus" = (CASE
         WHEN COALESCE("paidAmount", 0) + "creditAppliedAmount" >= "amount" THEN 'USED'
         WHEN COALESCE("paidAmount", 0) + "creditAppliedAmount" > 0 THEN 'PARTIALLY_USED'
         ELSE 'OPEN'
       END)::"public"."billings_creditstatus_enum"
       WHERE "type" = 'Credit Note'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN "creditStatus"`);
    await queryRunner.query(`DROP TYPE "public"."billings_creditstatus_enum"`);
  }
}
