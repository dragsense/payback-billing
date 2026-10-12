import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Cash and bank accounts: where the business keeps its money, and which of
 * them a client receipt went into or a supplier payment came out of.
 *
 * One new table, and one nullable column on each of the two payment tables —
 * a receipt or payment made before this names no account, which is what null
 * says.
 */
export class CashAccounts1790100000000 implements MigrationInterface {
  name = "CashAccounts1790100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "cash_accounts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "name" character varying(100) NOT NULL,
        "type" character varying(10) NOT NULL DEFAULT 'CASH',
        "currency" character varying(3) NOT NULL DEFAULT 'PKR',
        "bankName" character varying(100),
        "accountNo" character varying(60),
        "openingBalance" numeric(20,2) NOT NULL DEFAULT '0',
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_cash_accounts" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_cash_accounts_tenantId"
        ON "cash_accounts" ("tenantId")
    `);

    for (const table of ["client_receipts", "supplier_payments"]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "cashAccountId" uuid`,
      );
      // Partial: the book reads one account's rows; most old rows have none.
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_cashAccountId"
          ON "${table}" ("cashAccountId") WHERE "cashAccountId" IS NOT NULL
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ["supplier_payments", "client_receipts"]) {
      await queryRunner.query(`DROP INDEX IF EXISTS "idx_${table}_cashAccountId"`);
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "cashAccountId"`,
      );
    }
    await queryRunner.query(`DROP TABLE IF EXISTS "cash_accounts"`);
  }
}
