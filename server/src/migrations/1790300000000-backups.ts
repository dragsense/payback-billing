import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * One table for every backup — billings, products, suppliers, clients and
 * the large report exports — in place of `billing_backups` and
 * `report_exports`.
 *
 * A business holds one backup per kind, removed once downloaded or after a
 * week. Neither old table held anything worth carrying over (their files were
 * short-lived and nothing is deployed), so both are dropped with their rows.
 */
export class Backups1790300000000 implements MigrationInterface {
  name = "Backups1790300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "backups" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "type" character varying(30) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'PENDING',
        "title" character varying(255) NOT NULL,
        "fileName" character varying(255) NOT NULL,
        "filePath" character varying(500),
        "fileSize" integer NOT NULL DEFAULT 0,
        "rowCount" integer NOT NULL DEFAULT 0,
        "filters" jsonb,
        "message" text,
        "completedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_backups" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_backups_tenantId"
        ON "backups" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_backups_tenant_type"
        ON "backups" ("tenantId", "type")
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "billing_backups"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "report_exports"`);
  }

  /** The two old tables are not rebuilt — nothing reads them any more. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "backups"`);
  }
}
