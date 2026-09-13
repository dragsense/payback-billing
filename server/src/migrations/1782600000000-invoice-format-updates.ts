import { MigrationInterface, QueryRunner } from "typeorm";

export class InvoiceFormatUpdates1782600000000 implements MigrationInterface {
    name = 'InvoiceFormatUpdates1782600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Sales Tax Registration Number on the company letterhead
        await queryRunner.query(`
            ALTER TABLE "company_information"
            ADD COLUMN IF NOT EXISTS "strn" character varying(50)
        `);

        // Free-form label/value pairs rendered in the invoice details panel
        await queryRunner.query(`
            ALTER TABLE "billings"
            ADD COLUMN IF NOT EXISTS "additionalInformation" jsonb
        `);

        // Line item quantities must accept decimals (e.g. weights: 1030.50)
        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "quantity" TYPE numeric(20,2) USING "quantity"::numeric
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "quantity" TYPE bigint USING ROUND("quantity")::bigint
        `);
        await queryRunner.query(`
            ALTER TABLE "billings"
            DROP COLUMN IF EXISTS "additionalInformation"
        `);
        await queryRunner.query(`
            ALTER TABLE "company_information"
            DROP COLUMN IF EXISTS "strn"
        `);
    }
}
