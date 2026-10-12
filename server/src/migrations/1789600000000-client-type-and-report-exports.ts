import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A client's type (B2B, B2C, …), and the table behind report exports that
 * are prepared in the background.
 *
 * One defaulted column on `clients` — existing clients each have a company,
 * so they start as B2B — and one new table.
 */
export class ClientTypeAndReportExports1789600000000
  implements MigrationInterface
{
  name = "ClientTypeAndReportExports1789600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clients"
        ADD COLUMN IF NOT EXISTS "clientType" character varying(20) NOT NULL DEFAULT 'B2B'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "report_exports" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "group" character varying(20) NOT NULL,
        "report" character varying(60) NOT NULL,
        "title" character varying(255) NOT NULL,
        "query" jsonb,
        "status" character varying(20) NOT NULL DEFAULT 'PENDING',
        "fileName" character varying(255) NOT NULL,
        "filePath" character varying(500),
        "fileSize" integer NOT NULL DEFAULT 0,
        "rowCount" integer NOT NULL DEFAULT 0,
        "message" text,
        "completedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_report_exports" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_report_exports_tenantId"
        ON "report_exports" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_report_exports_tenant_user"
        ON "report_exports" ("tenantId", "createdByUserId", "createdAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "report_exports"`);
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "clientType"
    `);
  }
}
