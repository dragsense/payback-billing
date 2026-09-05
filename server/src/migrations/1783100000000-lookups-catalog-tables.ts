import type { MigrationInterface, QueryRunner } from "typeorm";

const TABLES = ["hs_codes", "rates", "item_nos", "sros", "uoms"] as const;

/**
 * Lookup catalog tables (HS / rates / item nos / SROs / UOMs) for FBR/PRA/Sindh.
 */
export class LookupsCatalogTables1783100000000 implements MigrationInterface {
  name = "LookupsCatalogTables1783100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${table}" (
          "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
          "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
          "tenantId" uuid,
          "createdByUserId" uuid,
          "updatedByUserId" uuid,
          "deletedByUserId" uuid,
          "deletedAt" TIMESTAMPTZ,
          "value" varchar(255) NOT NULL,
          "isSystem" boolean NOT NULL DEFAULT false
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "IDX_${table}_tenantId" ON "${table}" ("tenantId")
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "IDX_${table}_value" ON "${table}" ("value")
      `);
      await queryRunner.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "UQ_${table}_value_active"
        ON "${table}" ("value")
        WHERE "deletedAt" IS NULL
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [...TABLES].reverse()) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
  }
}
