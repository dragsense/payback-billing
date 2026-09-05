import { MigrationInterface, QueryRunner } from "typeorm";

export class SubscriptionsAddSendBillingsToFBR1778081856369 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "subscriptions"
            ADD COLUMN "sendBillingsToFBR" boolean NOT NULL DEFAULT false;
          `);

        await queryRunner.query(`
            ALTER TABLE "clientSubscriptions"
            ADD COLUMN "sendBillingsToFBR" boolean NOT NULL DEFAULT false;
          `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "clientSubscriptions"
            DROP COLUMN "sendBillingsToFBR";
          `);

        await queryRunner.query(`
            ALTER TABLE "subscriptions"
            DROP COLUMN "sendBillingsToFBR";
          `);
    }

}
