import { MigrationInterface, QueryRunner } from "typeorm";

export class BillingFbinvoices1778392824075 implements MigrationInterface {
    name = 'BillingFbinvoices1778392824075'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billings" ADD "fbrInvoices" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN "fbrInvoices"`);
    }

}
