import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateUnitPricePrecision1782228732489 implements MigrationInterface {
    name = 'UpdateUnitPricePrecision1782228732489'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "quantity" TYPE bigint
        `);

        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "unitPrice" TYPE numeric(20,2)
        `);

        await queryRunner.query(`
            ALTER TABLE "billings"
            ALTER COLUMN "amount" TYPE numeric(20,2)
        `);

        await queryRunner.query(`
            ALTER TABLE "billings"
            ALTER COLUMN "paidAmount" TYPE numeric(20,2)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "unitPrice" TYPE numeric(10,2)
        `);

        await queryRunner.query(`
            ALTER TABLE "billing_line_items"
            ALTER COLUMN "quantity" TYPE integer
        `);

        await queryRunner.query(`
            ALTER TABLE "billings"
            ALTER COLUMN "amount" TYPE numeric(10,2)
        `);

        await queryRunner.query(`
            ALTER TABLE "billings"
            ALTER COLUMN "paidAmount" TYPE numeric(10,2)
        `);
    }
}
