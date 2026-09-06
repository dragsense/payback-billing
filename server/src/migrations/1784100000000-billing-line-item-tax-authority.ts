import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `billing_line_items.isFbrTaxable` (boolean, added by
 * 1778352113301-add-company-banknotes-and-fbr-taxable) only distinguishes
 * FBR vs not-taxable. Businesses may file with FBR, PRA, or neither, so this
 * replaces it with a `taxAuthority` enum. Backfills true→FBR, false→NONE
 * before dropping the old column. Also adds `productId` (nullable) so a
 * line item can optionally deduct from inventory on billing creation.
 */
export class BillingLineItemTaxAuthority1784100000000
  implements MigrationInterface
{
  name = "BillingLineItemTaxAuthority1784100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."billing_line_items_taxauthority_enum" AS ENUM('FBR', 'PRA', 'NONE')
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ADD COLUMN IF NOT EXISTS "taxAuthority" "public"."billing_line_items_taxauthority_enum"
    `);
    await queryRunner.query(`
      UPDATE "billing_line_items"
      SET "taxAuthority" = CASE WHEN "isFbrTaxable"
        THEN 'FBR'::"public"."billing_line_items_taxauthority_enum"
        ELSE 'NONE'::"public"."billing_line_items_taxauthority_enum"
      END
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ALTER COLUMN "taxAuthority" SET NOT NULL,
      ALTER COLUMN "taxAuthority" SET DEFAULT 'NONE'
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "isFbrTaxable"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ADD COLUMN IF NOT EXISTS "productId" uuid
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "productId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ADD COLUMN IF NOT EXISTS "isFbrTaxable" boolean NOT NULL DEFAULT true
    `);
    await queryRunner.query(`
      UPDATE "billing_line_items"
      SET "isFbrTaxable" = ("taxAuthority" = 'FBR')
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "taxAuthority"
    `);
    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."billing_line_items_taxauthority_enum"
    `);
  }
}
