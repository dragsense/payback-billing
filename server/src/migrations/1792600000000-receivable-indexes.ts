import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Indexes for reading what clients owe: the receivables aging and a client's
 * ledger look billings and receipts up by business, client and currency.
 * Only live rows are indexed — deleted ones are never read there.
 */
export class ReceivableIndexes1792600000000 implements MigrationInterface {
  name = "ReceivableIndexes1792600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_billings_tenant_company_currency"
      ON "billings" ("tenantId", "companyId", "billingCurrency")
      WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_client_receipts_tenant_company_currency"
      ON "client_receipts" ("tenantId", "companyId", "currency")
      WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_client_receipts_tenant_company_currency"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_billings_tenant_company_currency"`,
    );
  }
}
