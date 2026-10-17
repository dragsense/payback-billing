import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Advance refunds: part of a posted receipt's advance paid back to the client.
 *
 * A new table, plus a defaulted `refundedAmount` on receipts. No existing
 * column changes and no existing row is touched — every receipt so far has
 * refunded nothing.
 */
export class ClientReceiptRefunds1791200000000 implements MigrationInterface {
  name = "ClientReceiptRefunds1791200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "client_receipts"
        ADD COLUMN IF NOT EXISTS "refundedAmount" numeric(20,2) NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "client_receipt_refunds" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "clientReceiptId" uuid NOT NULL,
        "documentNo" character varying(50) NOT NULL,
        "refundDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "method" character varying(30) NOT NULL DEFAULT 'cash',
        "chequeNo" character varying(50),
        "reference" character varying(100),
        "cashAccountId" uuid NOT NULL,
        "amount" numeric(20,2) NOT NULL,
        "reason" text NOT NULL,
        CONSTRAINT "PK_client_receipt_refunds" PRIMARY KEY ("id")
      )
    `);
    for (const [name, columns] of [
      ["idx_client_receipt_refunds_tenantId", `"tenantId"`],
      ["idx_client_receipt_refunds_receiptId", `"clientReceiptId"`],
      ["idx_client_receipt_refunds_cashAccountId", `"cashAccountId"`],
    ]) {
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS "${name}" ON "client_receipt_refunds" (${columns})`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_client_receipt_refunds_tenant_documentNo"
        ON "client_receipt_refunds" ("tenantId", "documentNo")
        WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "client_receipt_refunds"
          ADD CONSTRAINT "FK_client_receipt_refunds_clientReceiptId"
          FOREIGN KEY ("clientReceiptId") REFERENCES "client_receipts"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "client_receipt_refunds"`);
    await queryRunner.query(
      `ALTER TABLE "client_receipts" DROP COLUMN IF EXISTS "refundedAmount"`,
    );
  }
}
