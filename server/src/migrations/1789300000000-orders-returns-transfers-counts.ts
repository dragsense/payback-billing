import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The remaining stock documents: purchase orders, purchase returns, stock
 * transfers, stock adjustments and stock counts — and the link from a goods
 * receipt to the order it receives against.
 *
 * New tables, three new ledger movement types and two nullable columns on the
 * goods-receipt tables. Nothing existing changes meaning.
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

    // ── New ledger movement types ─────────────────────────────────────────
    for (const value of ["PURCHASE_RETURN", "TRANSFER_OUT", "TRANSFER_IN"]) {
      await queryRunner.query(`
        ALTER TYPE "public"."inventory_movements_type_enum"
          ADD VALUE IF NOT EXISTS '${value}'
      `);
    }

    // ── Purchase orders ───────────────────────────────────────────────────
    await createEnum("purchase_orders_status_enum", [
      "DRAFT",
      "APPROVED",
      "PARTIALLY_RECEIVED",
      "RECEIVED",
      "CLOSED",
      "CANCELLED",
    ]);
    await header(
      "purchase_orders",
      `"supplierId" uuid NOT NULL,
       "orderDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "expectedDate" date,
       "warehouseId" uuid,
       "status" "public"."purchase_orders_status_enum" NOT NULL DEFAULT 'DRAFT',
       "subtotal" numeric(20,2) NOT NULL DEFAULT '0',
       "taxAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "totalAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "terms" text,
       "notes" text,
       "approvedAt" TIMESTAMP WITH TIME ZONE,
       "approvedByUserId" uuid,
       ${cancelled}`,
    );
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchase_orders_supplierId"
        ON "purchase_orders" ("supplierId")
    `);
    await foreignKey("purchase_orders", "supplierId", "suppliers");
    await foreignKey("purchase_orders", "warehouseId", "warehouses");
    await lines(
      "purchase_order_items",
      "purchaseOrderId",
      "purchase_orders",
      `"unit" character varying(50),
       "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
       "quantity" numeric(20,4) NOT NULL,
       "unitCost" numeric(20,6) NOT NULL DEFAULT '0',
       "discountPercent" numeric(5,2) NOT NULL DEFAULT '0',
       "taxRate" numeric(5,2) NOT NULL DEFAULT '0',
       "lineSubtotal" numeric(20,2) NOT NULL DEFAULT '0',
       "taxAmount" numeric(20,2) NOT NULL DEFAULT '0',
       "lineTotal" numeric(20,2) NOT NULL DEFAULT '0',
       "receivedQty" numeric(20,4) NOT NULL DEFAULT '0'`,
    );

    // A goods receipt may receive against an order.
    await queryRunner.query(`
      ALTER TABLE "goods_receipts" ADD COLUMN IF NOT EXISTS "purchaseOrderId" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "goods_receipt_items"
        ADD COLUMN IF NOT EXISTS "purchaseOrderItemId" uuid
    `);
    await foreignKey("goods_receipts", "purchaseOrderId", "purchase_orders");
    await foreignKey(
      "goods_receipt_items",
      "purchaseOrderItemId",
      "purchase_order_items",
    );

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

    // ── Stock transfers ───────────────────────────────────────────────────
    await createEnum("stock_transfers_status_enum", [
      "DRAFT",
      "IN_TRANSIT",
      "RECEIVED",
      "CANCELLED",
    ]);
    await header(
      "stock_transfers",
      `"transferDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "fromWarehouseId" uuid NOT NULL,
       "toWarehouseId" uuid NOT NULL,
       "status" "public"."stock_transfers_status_enum" NOT NULL DEFAULT 'DRAFT',
       "notes" text,
       "dispatchedAt" TIMESTAMP WITH TIME ZONE,
       "dispatchedByUserId" uuid,
       "receivedAt" TIMESTAMP WITH TIME ZONE,
       "receivedByUserId" uuid,
       ${cancelled}`,
    );
    await foreignKey("stock_transfers", "fromWarehouseId", "warehouses");
    await foreignKey("stock_transfers", "toWarehouseId", "warehouses");
    await lines(
      "stock_transfer_items",
      "stockTransferId",
      "stock_transfers",
      `"unit" character varying(50),
       "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
       "quantity" numeric(20,4) NOT NULL,
       "toLocationId" uuid,
       "unitCost" numeric(20,6),
       "places" jsonb`,
    );
    await foreignKey("stock_transfer_items", "toLocationId", "warehouse_locations");

    // ── Stock counts (before adjustments, which point back at them) ───────
    await createEnum("stock_counts_status_enum", ["DRAFT", "POSTED", "CANCELLED"]);
    await header(
      "stock_counts",
      `"countDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
       "warehouseId" uuid NOT NULL,
       "status" "public"."stock_counts_status_enum" NOT NULL DEFAULT 'DRAFT',
       "notes" text,
       "stockAdjustmentId" uuid,
       "postedAt" TIMESTAMP WITH TIME ZONE,
       "postedByUserId" uuid,
       ${cancelled}`,
    );
    await foreignKey("stock_counts", "warehouseId", "warehouses");
    await lines(
      "stock_count_items",
      "stockCountId",
      "stock_counts",
      `"locationId" uuid,
       "batchId" uuid,
       "systemQty" numeric(20,4) NOT NULL DEFAULT '0',
       "countedQty" numeric(20,4)`,
    );
    await foreignKey("stock_count_items", "locationId", "warehouse_locations");
    await foreignKey("stock_count_items", "batchId", "batches");

    // ── Stock adjustments ─────────────────────────────────────────────────
    await createEnum("stock_adjustments_reason_enum", [
      "DAMAGE",
      "EXPIRY",
      "THEFT",
      "COUNT_DIFFERENCE",
      "OTHER",
    ]);
    await createEnum("stock_adjustments_status_enum", [
      "DRAFT",
      "PENDING_APPROVAL",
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
       "stockCountId" uuid,
       "totalValue" numeric(20,2),
       "postedAt" TIMESTAMP WITH TIME ZONE,
       "postedByUserId" uuid,
       "approvedByUserId" uuid,
       ${cancelled}`,
    );
    await foreignKey("stock_adjustments", "warehouseId", "warehouses");
    await foreignKey("stock_adjustments", "stockCountId", "stock_counts", "SET NULL");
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
    // The three movement types stay: Postgres cannot drop an enum value, and
    // an unused one is harmless.
    await queryRunner.query(`
      DELETE FROM "input_tax_records" WHERE "purchaseReturnId" IS NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "input_tax_records" DROP COLUMN IF EXISTS "purchaseReturnId"
    `);
    for (const table of [
      "stock_adjustment_items",
      "stock_adjustments",
      "stock_count_items",
      "stock_counts",
      "stock_transfer_items",
      "stock_transfers",
      "purchase_return_items",
      "purchase_returns",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
    await queryRunner.query(`
      ALTER TABLE "goods_receipt_items"
        DROP CONSTRAINT IF EXISTS "FK_goods_receipt_items_purchaseOrderItemId"
    `);
    await queryRunner.query(`
      ALTER TABLE "goods_receipt_items" DROP COLUMN IF EXISTS "purchaseOrderItemId"
    `);
    await queryRunner.query(`
      ALTER TABLE "goods_receipts"
        DROP CONSTRAINT IF EXISTS "FK_goods_receipts_purchaseOrderId"
    `);
    await queryRunner.query(`
      ALTER TABLE "goods_receipts" DROP COLUMN IF EXISTS "purchaseOrderId"
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchase_order_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchase_orders"`);
    for (const name of [
      "stock_adjustments_status_enum",
      "stock_adjustments_reason_enum",
      "stock_counts_status_enum",
      "stock_transfers_status_enum",
      "purchase_returns_status_enum",
      "purchase_orders_status_enum",
    ]) {
      await queryRunner.query(`DROP TYPE IF EXISTS "public"."${name}"`);
    }
  }
}
