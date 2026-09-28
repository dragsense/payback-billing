import { MigrationInterface, QueryRunner } from "typeorm";

export class BillingHistory1784900000000 implements MigrationInterface {
    name = 'BillingHistory1784900000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TYPE "public"."billing_history_status_enum" AS ENUM(
                'PENDING', 'PAID', 'PARTIALLY_PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED', 'FAILED'
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "billing_history" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "tenantId" uuid,
                "createdByUserId" uuid,
                "updatedByUserId" uuid,
                "deletedByUserId" uuid,
                "deletedAt" TIMESTAMP WITH TIME ZONE,
                "billingId" uuid NOT NULL,
                "status" "public"."billing_history_status_enum" NOT NULL,
                "source" character varying(100) NOT NULL,
                "message" character varying(255),
                "metadata" jsonb,
                "occurredAt" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_billing_history_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_billing_history_tenantId" ON "billing_history" ("tenantId")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_billing_history_billingId" ON "billing_history" ("billingId")
        `);
        await queryRunner.query(`
            ALTER TABLE "billing_history"
            ADD CONSTRAINT "FK_billing_history_billingId"
            FOREIGN KEY ("billingId") REFERENCES "billings"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "billing_history" DROP CONSTRAINT "FK_billing_history_billingId"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_billing_history_billingId"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_billing_history_tenantId"`);
        await queryRunner.query(`DROP TABLE "billing_history"`);
        await queryRunner.query(`DROP TYPE "public"."billing_history_status_enum"`);
    }
}
