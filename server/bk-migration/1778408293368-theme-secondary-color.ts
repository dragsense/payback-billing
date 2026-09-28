import { MigrationInterface, QueryRunner } from "typeorm";

export class ThemeSecondaryColor1778408293368 implements MigrationInterface {
    name = 'ThemeSecondaryColor1778408293368'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "business_themes" ADD "secondaryColorLight" character varying(50)`);
        await queryRunner.query(`ALTER TABLE "business_themes" ADD "secondaryColorDark" character varying(50)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "business_themes" DROP COLUMN "secondaryColorDark"`);
        await queryRunner.query(`ALTER TABLE "business_themes" DROP COLUMN "secondaryColorLight"`);
    }

}
