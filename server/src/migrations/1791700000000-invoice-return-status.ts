import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A sales invoice's return status — partly returned or returned — so the
 * invoice shows its goods came back. Measured by quantity: each of its lines
 * against what credit notes that still stand brought back of it. Existing
 * invoices get theirs from the credit notes already raised against them.
 */
export class InvoiceReturnStatus1791700000000 implements MigrationInterface {
  name = "InvoiceReturnStatus1791700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."billings_returnstatus_enum" AS ENUM('PARTIALLY_RETURNED', 'RETURNED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" ADD "returnStatus" "public"."billings_returnstatus_enum"`,
    );
    await queryRunner.query(
      `WITH lines AS (
         SELECT li."billingId", li."quantity",
                COALESCE((SELECT SUM(r."quantity")
                  FROM "billing_line_items" r
                  JOIN "billings" n ON n."id" = r."billingId"
                  WHERE r."sourceLineItemId" = li."id" AND r."deletedAt" IS NULL
                    AND n."deletedAt" IS NULL AND n."status" <> 'CANCELLED'), 0) AS "back"
         FROM "billing_line_items" li
         WHERE li."deletedAt" IS NULL
       ),
       invoices AS (
         SELECT "billingId",
                BOOL_AND("back" >= "quantity") AS "all",
                BOOL_OR("back" > 0) AS "any"
         FROM lines GROUP BY "billingId"
       )
       UPDATE "billings" b
       SET "returnStatus" = (CASE WHEN i."all" THEN 'RETURNED' ELSE 'PARTIALLY_RETURNED' END)::"public"."billings_returnstatus_enum"
       FROM invoices i
       WHERE i."billingId" = b."id" AND i."any"
         AND b."type" = 'Sale Invoice'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN "returnStatus"`);
    await queryRunner.query(`DROP TYPE "public"."billings_returnstatus_enum"`);
  }
}
