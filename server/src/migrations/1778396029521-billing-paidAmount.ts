import { MigrationInterface, QueryRunner } from "typeorm";

export class BillingPaidAmount1778396029521 implements MigrationInterface {
    name = 'BillingPaidAmount1778396029521'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billings" ADD "paidAmount" numeric(10,2)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN "paidAmount"`);
    }

}
