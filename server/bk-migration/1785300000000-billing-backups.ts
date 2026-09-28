import { MigrationInterface, QueryRunner } from "typeorm";

/** `billing_backups` — generated zip bundles of per-year billing workbooks. */
export class BillingBackups1785300000000 implements MigrationInterface {
  name = "BillingBackups1785300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "billing_backups" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "userId" uuid,
        "fileName" character varying(255) NOT NULL,
        "filePath" character varying(500) NOT NULL DEFAULT '',
        "fileSize" bigint NOT NULL DEFAULT 0,
        "startDate" date,
        "endDate" date,
        "status" character varying(50) NOT NULL DEFAULT 'PENDING',
        "message" text,
        CONSTRAINT "PK_billing_backups_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_billing_backups_tenantId"
      ON "billing_backups" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_billing_backups_userId"
      ON "billing_backups" ("userId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_billing_backups_userId"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_billing_backups_tenantId"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "billing_backups"`);
  }
}
