import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Serial / IMEI tracking and landed cost.
 *
 * New tables for the serial-numbered units and for landed cost documents, a
 * `LANDED_COST` ledger movement, the serials typed on a receiving line, and a
 * product's weight (for sharing charges out by weight). Every column added to
 * an existing table is nullable — nothing existing changes meaning.
 */
export class SerialsAndLandedCost1789500000000 implements MigrationInterface {
  name = "SerialsAndLandedCost1789500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const base = `
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "tenantId" uuid,
      "createdByUserId" uuid,
      "updatedByUserId" uuid,
      "deletedByUserId" uuid,
      "deletedAt" TIMESTAMP WITH TIME ZONE`;

    const createEnum = (name: string, values: string[]) =>
      queryRunner.query(`
        DO $$ BEGIN
          CREATE TYPE "public"."${name}"
            AS ENUM(${values.map((v) => `'${v}'`).join(", ")});
        EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      `);

    const foreignKey = (
      table: string,
      column: string,
      target: string,
      onDelete: "CASCADE" | "SET NULL" | "NO ACTION" = "NO ACTION",
    ) =>
      queryRunner.query(`
        DO $$ BEGIN
          ALTER TABLE "${table}"
            ADD CONSTRAINT "FK_${table}_${column}"
            FOREIGN KEY ("${column}") REFERENCES "${target}"("id")
            ON DELETE ${onDelete} ON UPDATE NO ACTION;
        EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      `);

    const table = async (name: string, columns: string) => {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${name}" (${base},
          ${columns},
          CONSTRAINT "PK_${name}" PRIMARY KEY ("id")
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${name}_tenantId" ON "${name}" ("tenantId")
      `);
    };

    // ── Existing tables ───────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TYPE "public"."inventory_movements_type_enum"
        ADD VALUE IF NOT EXISTS 'LANDED_COST'
    `);
    await queryRunner.query(`
      ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "weight" numeric(20,4)
    `);
    for (const items of [
      "goods_receipt_items",
      "purchase_items",
      "opening_stock_items",
    ]) {
      await queryRunner.query(`
        ALTER TABLE "${items}" ADD COLUMN IF NOT EXISTS "serials" jsonb
      `);
    }

    // ── Serial-numbered units ─────────────────────────────────────────────
    await createEnum("product_serials_status_enum", [
      "IN_STOCK",
      "SOLD",
      "RETURNED",
      "DAMAGED",
    ]);
    await table(
      "product_serials",
      `"productId" uuid NOT NULL,
       "serialNo" character varying(100) NOT NULL,
       "status" "public"."product_serials_status_enum" NOT NULL DEFAULT 'IN_STOCK',
       "warehouseId" uuid,
       "locationId" uuid,
       "unitCost" numeric(20,6),
       "sourceType" character varying(50),
       "sourceId" uuid,
       "sourceNo" character varying(50),
       "receivedAt" TIMESTAMP WITH TIME ZONE,
       "billingId" uuid,
       "billingLineItemId" uuid,
       "billingNo" character varying(100),
       "soldAt" TIMESTAMP WITH TIME ZONE,
       "notes" text`,
    );
    // One unit per serial number per product, among the rows still in use.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_product_serials_tenant_product_serialNo"
        ON "product_serials" ("tenantId", "productId", "serialNo")
        WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_product_serials_product_status"
        ON "product_serials" ("productId", "status")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_product_serials_source"
        ON "product_serials" ("sourceType", "sourceId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_product_serials_billingLineItemId"
        ON "product_serials" ("billingLineItemId")
    `);
    await foreignKey("product_serials", "productId", "products");
    await foreignKey("product_serials", "warehouseId", "warehouses");

    // ── Landed cost ───────────────────────────────────────────────────────
    await createEnum("landed_costs_status_enum", ["DRAFT", "POSTED", "CANCELLED"]);
    await createEnum("landed_costs_method_enum", ["VALUE", "QUANTITY", "WEIGHT"]);
    await createEnum("landed_cost_charges_type_enum", [
      "FREIGHT",
      "CUSTOMS_DUTY",
      "CLEARING",
      "LOADING",
      "OTHER",
    ]);
    await table(
      "landed_costs",
      `"documentNo" character varying(50) NOT NULL,
       "costDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "goodsReceiptId" uuid,
       "purchaseId" uuid,
       "method" "public"."landed_costs_method_enum" NOT NULL DEFAULT 'VALUE',
       "currency" character varying(3) NOT NULL DEFAULT 'PKR',
       "conversionRate" numeric(18,6),
       "totalAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "status" "public"."landed_costs_status_enum" NOT NULL DEFAULT 'DRAFT',
       "notes" text,
       "postedAt" TIMESTAMP WITH TIME ZONE,
       "postedByUserId" uuid,
       "cancelledAt" TIMESTAMP WITH TIME ZONE,
       "cancelledByUserId" uuid,
       "cancelReason" text`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_landed_costs_tenant_documentNo"
        ON "landed_costs" ("tenantId", "documentNo")
    `);
    await foreignKey("landed_costs", "goodsReceiptId", "goods_receipts");
    await foreignKey("landed_costs", "purchaseId", "purchases");

    await table(
      "landed_cost_charges",
      `"landedCostId" uuid NOT NULL,
       "type" "public"."landed_cost_charges_type_enum" NOT NULL,
       "description" character varying(255),
       "amount" numeric(20,2) NOT NULL DEFAULT '0'`,
    );
    await table(
      "landed_cost_allocations",
      `"landedCostId" uuid NOT NULL,
       "productId" uuid NOT NULL,
       "warehouseId" uuid NOT NULL,
       "quantity" numeric(20,4) NOT NULL DEFAULT '0',
       "allocatedAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "capitalisedAmount" numeric(20,2) NOT NULL DEFAULT '0'`,
    );
    for (const lines of ["landed_cost_charges", "landed_cost_allocations"]) {
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${lines}_landedCostId"
          ON "${lines}" ("landedCostId")
      `);
      await foreignKey(lines, "landedCostId", "landed_costs", "CASCADE");
    }
    await foreignKey("landed_cost_allocations", "productId", "products");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The `LANDED_COST` movement type stays: Postgres cannot drop an enum
    // value, and an unused one is harmless.
    for (const name of [
      "landed_cost_allocations",
      "landed_cost_charges",
      "landed_costs",
      "product_serials",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${name}"`);
    }
    for (const name of [
      "landed_cost_charges_type_enum",
      "landed_costs_method_enum",
      "landed_costs_status_enum",
      "product_serials_status_enum",
    ]) {
      await queryRunner.query(`DROP TYPE IF EXISTS "public"."${name}"`);
    }
    for (const items of [
      "goods_receipt_items",
      "purchase_items",
      "opening_stock_items",
    ]) {
      await queryRunner.query(`
        ALTER TABLE "${items}" DROP COLUMN IF EXISTS "serials"
      `);
    }
    await queryRunner.query(`
      ALTER TABLE "products" DROP COLUMN IF EXISTS "weight"
    `);
  }
}
