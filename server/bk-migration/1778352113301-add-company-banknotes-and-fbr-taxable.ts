import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCompanyBanknotesAndFbrTaxable1778352113301 implements MigrationInterface {
    name = 'AddCompanyBanknotesAndFbrTaxable1778352113301'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billing_line_items" ADD "isFbrTaxable" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "company_information" ADD "bankNotes" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "company_information" DROP COLUMN "bankNotes"`);
        await queryRunner.query(`ALTER TABLE "billing_line_items" DROP COLUMN "isFbrTaxable"`);
    }

}
