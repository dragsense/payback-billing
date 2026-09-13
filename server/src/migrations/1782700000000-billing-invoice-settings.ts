import { MigrationInterface, QueryRunner } from "typeorm";

export class BillingInvoiceSettings1782700000000 implements MigrationInterface {
    name = 'BillingInvoiceSettings1782700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Per-invoice display toggles (hide line items, FBR details, bank details, ...)
        await queryRunner.query(`
            ALTER TABLE "billings"
            ADD COLUMN IF NOT EXISTS "invoiceSettings" jsonb
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billings"
            DROP COLUMN IF EXISTS "invoiceSettings"
        `);
    }
}
