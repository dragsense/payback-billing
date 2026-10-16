import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Every row without a tenant takes the platform business's tenant (the
 * one marked `isPlatform`, which the seed creates). Shared catalogs (permissions, plans,
 * lookups) are read with `skipTenantScope`, so their tenant does not matter.
 */
export class PlatformBusiness1791000000000 implements MigrationInterface {
  name = "PlatformBusiness1791000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const tenantId = await this.platformTenantId(queryRunner);
    for (const table of await this.tenantTables(queryRunner)) {
      await queryRunner.query(
        `UPDATE "${table}" SET "tenantId" = $1 WHERE "tenantId" IS NULL`,
        [tenantId],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tenantId = await this.platformTenantId(queryRunner);
    for (const table of await this.tenantTables(queryRunner)) {
      await queryRunner.query(
        `UPDATE "${table}" SET "tenantId" = NULL WHERE "tenantId" = $1`,
        [tenantId],
      );
    }
  }

  private async platformTenantId(queryRunner: QueryRunner): Promise<string> {
    const [platform] = (await queryRunner.query(
      `SELECT "tenantId" FROM "businesses"
       WHERE "isPlatform" = true AND "deletedAt" IS NULL
       ORDER BY "createdAt" ASC LIMIT 1`,
    )) as { tenantId: string }[];
    if (!platform) {
      throw new Error(
        "Platform business (isPlatform) not found — start the server once so the seed creates it, then run the migrations",
      );
    }
    return platform.tenantId;
  }

  private async tenantTables(queryRunner: QueryRunner): Promise<string[]> {
    const rows = (await queryRunner.query(`
      SELECT c."table_name" AS "name"
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t."table_schema" = c."table_schema"
       AND t."table_name" = c."table_name"
      WHERE c."table_schema" = 'public' AND c."column_name" = 'tenantId'
        AND t."table_type" = 'BASE TABLE' AND c."table_name" <> 'businesses'
    `)) as { name: string }[];
    return rows.map((row) => row.name);
  }
}
