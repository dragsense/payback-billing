import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Sale types lookup catalog table — mirrors the shape of the other lookup
 * catalog tables (hs_codes / rates / item_nos / sros / uoms) plus two extra
 * columns carrying FBR scenario serial numbers (registered/unregistered).
 */
export class SaleTypesTable1785400000000 implements MigrationInterface {
  name = "SaleTypesTable1785400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sale_types" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMPTZ,
        "value" varchar(255) NOT NULL,
        "isSystem" boolean NOT NULL DEFAULT false,
        "registeredSerialNo" varchar(50),
        "unregisteredSerialNo" varchar(50),
        "rule" varchar(20)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sale_types_tenantId" ON "sale_types" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sale_types_value" ON "sale_types" ("value")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sale_types_value_active"
      ON "sale_types" ("value")
      WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "sale_types"`);
  }
}
