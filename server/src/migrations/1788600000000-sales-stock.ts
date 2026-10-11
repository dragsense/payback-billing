import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Sales invoices meet the stock ledger.
 *
 * A billing line that sells a stock item now records where the stock left
 * from and what it cost at that moment (`warehouseId`, `unitCost`,
 * `costAmount` — the cost of goods sold), and when it was put back if the
 * invoice was later cancelled or refunded (`stockReturnedAt`).
 *
 * Additive: every existing line keeps `NULL` in all four, which is exactly
 * what they mean — an invoice from before inventory was switched on moved no
 * stock, and nothing is written to the ledger for it.
 */
export class SalesStock1788600000000 implements MigrationInterface {
  name = "SalesStock1788600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TYPE "public"."inventory_movements_type_enum"
        ADD VALUE IF NOT EXISTS 'SALE_RETURN'
    `);

    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
        ADD COLUMN IF NOT EXISTS "warehouseId" uuid,
        ADD COLUMN IF NOT EXISTS "unitCost" numeric(20,6),
        ADD COLUMN IF NOT EXISTS "costAmount" numeric(20,2),
        ADD COLUMN IF NOT EXISTS "stockReturnedAt" TIMESTAMP WITH TIME ZONE
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billing_line_items"
          ADD CONSTRAINT "FK_billing_line_items_warehouseId"
          FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billing_line_items_productId"
        ON "billing_line_items" ("productId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // `SALE_RETURN` stays on the movement type: Postgres cannot drop an enum
    // value, and an unused one is harmless.
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_billing_line_items_productId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
        DROP CONSTRAINT IF EXISTS "FK_billing_line_items_warehouseId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
        DROP COLUMN IF EXISTS "stockReturnedAt",
        DROP COLUMN IF EXISTS "costAmount",
        DROP COLUMN IF EXISTS "unitCost",
        DROP COLUMN IF EXISTS "warehouseId"
    `);
  }
}
