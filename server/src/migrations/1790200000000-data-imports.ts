import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The record kept of every sheet import — the mapped ones and the FBR tax
 * template alike. Each row names its uploaded file, which is how the nightly
 * clean-up removes the two together.
 *
 * One new table; nothing existing changes.
 */
export class DataImports1790200000000 implements MigrationInterface {
  name = "DataImports1790200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "data_imports" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "type" character varying(30) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'UPLOADED',
        "fileId" uuid,
        "fileName" character varying(255) NOT NULL,
        "fileSize" integer NOT NULL DEFAULT 0,
        "headers" jsonb,
        "mapping" jsonb,
        "options" jsonb,
        "totalRows" integer NOT NULL DEFAULT 0,
        "processedRows" integer NOT NULL DEFAULT 0,
        "successCount" integer NOT NULL DEFAULT 0,
        "failedCount" integer NOT NULL DEFAULT 0,
        "skippedCount" integer NOT NULL DEFAULT 0,
        "errors" jsonb NOT NULL DEFAULT '[]',
        "message" text,
        "completedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_data_imports" PRIMARY KEY ("id"),
        CONSTRAINT "FK_data_imports_file" FOREIGN KEY ("fileId")
          REFERENCES "uploaded_files" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_data_imports_tenantId"
        ON "data_imports" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_data_imports_tenant_type"
        ON "data_imports" ("tenantId", "type", "createdAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "data_imports"`);
  }
}
