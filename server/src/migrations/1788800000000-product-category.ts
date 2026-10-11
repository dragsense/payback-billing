import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Two optional product fields the dashboard reports on: a free-text
 * `category` (sales by category) and a `minSalePrice` (lines sold below it are
 * flagged, never blocked).
 *
 * Additive: both are `NULL` on every existing product, which means "no
 * category" and "no minimum".
 */
export class ProductCategory1788800000000 implements MigrationInterface {
  name = "ProductCategory1788800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "products"
        ADD COLUMN IF NOT EXISTS "category" character varying(100),
        ADD COLUMN IF NOT EXISTS "minSalePrice" numeric(20,2)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_products_tenant_category"
        ON "products" ("tenantId", "category")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_products_tenant_category"`);
    await queryRunner.query(`
      ALTER TABLE "products"
        DROP COLUMN IF EXISTS "minSalePrice",
        DROP COLUMN IF EXISTS "category"
    `);
  }
}
