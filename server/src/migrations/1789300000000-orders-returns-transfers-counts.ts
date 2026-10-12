import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The remaining stock documents: purchase returns and stock adjustments.
 *
 * New tables and a new ledger movement type. Nothing existing changes meaning.
 */
export class OrdersReturnsTransfersCounts1789300000000
  implements MigrationInterface
{
  name = "OrdersReturnsTransfersCounts1789300000000";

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

    /** What every cancellable document carries. */
    const cancelled = `
      "cancelledAt" TIMESTAMP WITH TIME ZONE,
      "cancelledByUserId" uuid,
      "cancelReason" text`;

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

    /** A document header: its table, tenant index and unique number. */
    const header = async (table: string, columns: string) => {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${table}" (${base},
          "documentNo" character varying(50) NOT NULL,
          ${columns},
          CONSTRAINT "PK_${table}" PRIMARY KEY ("id")
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_tenantId" ON "${table}" ("tenantId")
      `);
      await queryRunner.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "uq_${table}_tenant_documentNo"
          ON "${table}" ("tenantId", "documentNo")
      `);
    };

    /** A document's lines, tied to their header. */
    const lines = async (
      table: string,
      parentColumn: string,
      parentTable: string,
      columns: string,
    ) => {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${table}" (${base},
          "${parentColumn}" uuid NOT NULL,
          "productId" uuid NOT NULL,
          ${columns},
          CONSTRAINT "PK_${table}" PRIMARY KEY ("id")
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_tenantId" ON "${table}" ("tenantId")
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_${parentColumn}"
          ON "${table}" ("${parentColumn}")
      `);
      await foreignKey(table, parentColumn, parentTable, "CASCADE");
      await foreignKey(table, "productId", "products");
    };

    // ── New ledger movement type ───────────────────────────────────────────
    await queryRunner.query(`
      ALTER TYPE "public"."inventory_movements_type_enum"
        ADD VALUE IF NOT EXISTS 'PURCHASE_RETURN'
    `);

    // ── Purchase returns ──────────────────────────────────────────────────
    await createEnum("purchase_returns_status_enum", [
      "DRAFT",
      "POSTED",
      "CANCELLED",
    ]);
    await header(
      "purchase_returns",
      `"supplierId" uuid NOT NULL,
       "purchaseId" uuid,
       "returnDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "warehouseId" uuid NOT NULL,
       "reason" character varying(500) NOT NULL,
       "status" "public"."purchase_returns_status_enum" NOT NULL DEFAULT 'DRAFT',
       "subtotal" numeric(20,2) NOT NULL DEFAULT '0',
       "taxAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "totalAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "appliedAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "unappliedAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "notes" text,
       "postedAt" TIMESTAMP WITH TIME ZONE,
       "postedByUserId" uuid,
       ${cancelled}`,
    );
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchase_returns_supplier_date"
        ON "purchase_returns" ("supplierId", "returnDate")
    `);
    await foreignKey("purchase_returns", "supplierId", "suppliers");
    await foreignKey("purchase_returns", "purchaseId", "purchases");
    await foreignKey("purchase_returns", "warehouseId", "warehouses");
    await lines(
      "purchase_return_items",
      "purchaseReturnId",
      "purchase_returns",
      `"unit" character varying(50),
       "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
       "quantity" numeric(20,4) NOT NULL,
       "unitCost" numeric(20,6) NOT NULL DEFAULT '0',
       "taxRate" numeric(5,2) NOT NULL DEFAULT '0',
       "lineSubtotal" numeric(20,2) NOT NULL DEFAULT '0',
       "taxAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "lineTotal" numeric(20,2) NOT NULL DEFAULT '0',
       "places" jsonb`,
    );

    // A return writes a negative line in the input tax register, with or
    // without an invoice behind it.
    await queryRunner.query(`
      ALTER TABLE "input_tax_records" ALTER COLUMN "purchaseId" DROP NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "input_tax_records"
        ADD COLUMN IF NOT EXISTS "purchaseReturnId" uuid
    `);
    await foreignKey(
      "input_tax_records",
      "purchaseReturnId",
      "purchase_returns",
      "CASCADE",
    );

    // ── Stock adjustments ─────────────────────────────────────────────────
    await createEnum("stock_adjustments_reason_enum", [
      "DAMAGE",
      "EXPIRY",
      "THEFT",
      "OTHER",
    ]);
    await createEnum("stock_adjustments_status_enum", [
      "DRAFT",
      "POSTED",
      "CANCELLED",
    ]);
    await header(
      "stock_adjustments",
      `"adjustmentDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "warehouseId" uuid NOT NULL,
       "reason" "public"."stock_adjustments_reason_enum" NOT NULL,
       "status" "public"."stock_adjustments_status_enum" NOT NULL DEFAULT 'DRAFT',
       "notes" text NOT NULL,
       "totalValue" numeric(20,2),
       "postedAt" TIMESTAMP WITH TIME ZONE,
       "postedByUserId" uuid,
       ${cancelled}`,
    );
    await foreignKey("stock_adjustments", "warehouseId", "warehouses");
    await lines(
      "stock_adjustment_items",
      "stockAdjustmentId",
      "stock_adjustments",
      `"locationId" uuid,
       "batchId" uuid,
       "quantityChange" numeric(20,4) NOT NULL,
       "unitCost" numeric(20,6),
       "value" numeric(20,2),
       "places" jsonb`,
    );
    await foreignKey("stock_adjustment_items", "locationId", "warehouse_locations");
    await foreignKey("stock_adjustment_items", "batchId", "batches");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The movement type stays: Postgres cannot drop an enum value, and an
    // unused one is harmless.
    await queryRunner.query(`
      DELETE FROM "input_tax_records" WHERE "purchaseReturnId" IS NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "input_tax_records" DROP COLUMN IF EXISTS "purchaseReturnId"
    `);
    for (const table of [
      "stock_adjustment_items",
      "stock_adjustments",
      "purchase_return_items",
      "purchase_returns",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
    for (const name of [
      "stock_adjustments_status_enum",
      "stock_adjustments_reason_enum",
      "purchase_returns_status_enum",
    ]) {
      await queryRunner.query(`DROP TYPE IF EXISTS "public"."${name}"`);
    }
  }
}
