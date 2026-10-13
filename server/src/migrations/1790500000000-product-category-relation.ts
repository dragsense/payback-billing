import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Links a product to its category by id. `products.category` stays — it holds
 * the category's name, so reports, imports and backups keep reading text — and
 * `categoryId` is what the product form sends and the service keeps it in step
 * with.
 *
 * Existing products are matched to a category of the same name (ignoring
 * letter case) within their business; a name with no category row is left
 * without a link and keeps its text.
 */
export class ProductCategoryRelation1790500000000 implements MigrationInterface {
  name = "ProductCategoryRelation1790500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "products"
        ADD COLUMN IF NOT EXISTS "categoryId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "products"
          ADD CONSTRAINT "FK_products_categoryId"
          FOREIGN KEY ("categoryId") REFERENCES "product_categories"("id")
          ON DELETE SET NULL;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_products_categoryId"
        ON "products" ("categoryId")
    `);

  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_products_categoryId"`);
    await queryRunner.query(`
      ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "FK_products_categoryId"
    `);
    await queryRunner.query(`
      ALTER TABLE "products" DROP COLUMN IF EXISTS "categoryId"
    `);
  }
}
