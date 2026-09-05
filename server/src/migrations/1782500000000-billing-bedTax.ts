import { MigrationInterface, QueryRunner } from "typeorm";

export class BillingBedTax1782500000000 implements MigrationInterface {
    name = 'BillingBedTax1782500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billings"
            ADD COLUMN IF NOT EXISTS "bedTax" numeric(5,2) DEFAULT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billings"
            DROP COLUMN IF EXISTS "bedTax"
        `);
    }
}
