import { MigrationInterface, QueryRunner } from "typeorm";

export class CompanyCountry1778692921930 implements MigrationInterface {
    name = 'CompanyCountry1778692921930'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "company_information" ADD "companyCountry" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "company_information" DROP COLUMN "companyCountry"`);
    }

}
