import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The ground the purchase and inventory module stands on: suppliers,
 * warehouses, the wider product record, a stock ledger that knows *where* and
 * *at what cost*, and the opening stock document that puts the first stock in.
 *
 * Billing is not touched. The stock tables (`products`, `inventory_movements`)
 * carry no real data yet, so they are widened in place; nothing is backfilled
 * and no ledger row is written for a past invoice — a business's stock starts
 * with its opening stock document, after it turns inventory on.
 *
 * Quantities move from 2 to 4 decimals and unit costs are kept to 6; money
 * totals stay at 2.
 */
export class InventoryFoundation1788500000000 implements MigrationInterface {
  name = "InventoryFoundation1788500000000";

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

    const tenantIndex = (table: string) =>
      queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_tenantId" ON "${table}" ("tenantId")
      `);

    const foreignKey = (
      table: string,
      column: string,
      target: string,
      onDelete: "CASCADE" | "SET NULL" | "NO ACTION",
    ) =>
      queryRunner.query(`
        DO $$ BEGIN
          ALTER TABLE "${table}"
            ADD CONSTRAINT "FK_${table}_${column}"
            FOREIGN KEY ("${column}") REFERENCES "${target}"("id")
            ON DELETE ${onDelete} ON UPDATE NO ACTION;
        EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      `);

    // ── Warehouses ────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "warehouses" (${base},
        "code" character varying(30) NOT NULL,
        "name" character varying(255) NOT NULL,
        "address" character varying(500),
        "city" character varying(100),
        "isDefault" boolean NOT NULL DEFAULT false,
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_warehouses" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("warehouses");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_warehouses_tenant_code"
        ON "warehouses" ("tenantId", "code") WHERE "deletedAt" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "warehouse_locations" (${base},
        "warehouseId" uuid NOT NULL,
        "code" character varying(50) NOT NULL,
        "name" character varying(255),
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_warehouse_locations" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("warehouse_locations");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_warehouse_locations_warehouse_code"
        ON "warehouse_locations" ("warehouseId", "code") WHERE "deletedAt" IS NULL
    `);
    await foreignKey("warehouse_locations", "warehouseId", "warehouses", "CASCADE");

    // ── Suppliers ─────────────────────────────────────────────────────────
    await createEnum("suppliers_type_enum", [
      "MANUFACTURER",
      "DISTRIBUTOR",
      "IMPORTER",
      "LOCAL_VENDOR",
    ]);
    await createEnum("suppliers_status_enum", ["ACTIVE", "BLOCKED"]);
    await createEnum("suppliers_filerstatus_enum", [
      "FILER",
      "NON_FILER",
      "UNKNOWN",
    ]);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "suppliers" (${base},
        "code" character varying(30) NOT NULL,
        "name" character varying(255) NOT NULL,
        "type" "public"."suppliers_type_enum" NOT NULL DEFAULT 'LOCAL_VENDOR',
        "contactPerson" character varying(255),
        "phone" character varying(30),
        "phoneAlt" character varying(30),
        "email" character varying(255),
        "address" character varying(500),
        "city" character varying(100),
        "province" character varying(100),
        "ntn" character varying(20),
        "cnic" character varying(20),
        "strn" character varying(20),
        "isSalesTaxRegistered" boolean NOT NULL DEFAULT false,
        "filerStatus" "public"."suppliers_filerstatus_enum" NOT NULL DEFAULT 'UNKNOWN',
        "lastAtlCheckDate" date,
        "paymentTermsDays" integer NOT NULL DEFAULT 0,
        "creditLimit" numeric(20,2),
        "currency" character varying(3) NOT NULL DEFAULT 'PKR',
        "bankName" character varying(255),
        "accountTitle" character varying(255),
        "iban" character varying(34),
        "openingBalance" numeric(20,2) NOT NULL DEFAULT '0',
        "status" "public"."suppliers_status_enum" NOT NULL DEFAULT 'ACTIVE',
        CONSTRAINT "PK_suppliers" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("suppliers");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_suppliers_tenant_code"
        ON "suppliers" ("tenantId", "code") WHERE "deletedAt" IS NULL
    `);

    // ── Products: units, tracking, reorder points, cost ──────────────────
    await createEnum("products_trackingtype_enum", ["NONE", "BATCH", "SERIAL"]);
    await queryRunner.query(`
      ALTER TABLE "products"
        ADD COLUMN IF NOT EXISTS "purchaseUnit" character varying(50),
        ADD COLUMN IF NOT EXISTS "saleUnit" character varying(50),
        ADD COLUMN IF NOT EXISTS "trackInventory" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "trackingType" "public"."products_trackingtype_enum" NOT NULL DEFAULT 'NONE',
        ADD COLUMN IF NOT EXISTS "reorderQty" numeric(20,4),
        ADD COLUMN IF NOT EXISTS "minStock" numeric(20,4),
        ADD COLUMN IF NOT EXISTS "maxStock" numeric(20,4),
        ADD COLUMN IF NOT EXISTS "defaultWarehouseId" uuid,
        ADD COLUMN IF NOT EXISTS "defaultLocationId" uuid,
        ADD COLUMN IF NOT EXISTS "lastPurchaseRate" numeric(20,6),
        ADD COLUMN IF NOT EXISTS "averageCost" numeric(20,6) NOT NULL DEFAULT '0'
    `);
    await queryRunner.query(`
      ALTER TABLE "products"
        ALTER COLUMN "quantityOnHand" TYPE numeric(20,4),
        ALTER COLUMN "reorderLevel" TYPE numeric(20,4)
    `);
    await foreignKey("products", "defaultWarehouseId", "warehouses", "SET NULL");
    await foreignKey(
      "products",
      "defaultLocationId",
      "warehouse_locations",
      "SET NULL",
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "product_units" (${base},
        "productId" uuid NOT NULL,
        "unit" character varying(50) NOT NULL,
        "factor" numeric(20,6) NOT NULL,
        CONSTRAINT "PK_product_units" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("product_units");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_product_units_product_unit"
        ON "product_units" ("productId", lower("unit"))
    `);
    await foreignKey("product_units", "productId", "products", "CASCADE");

    // ── Supplier ↔ product (optional) ────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_products" (${base},
        "supplierId" uuid NOT NULL,
        "productId" uuid NOT NULL,
        "supplierItemCode" character varying(100),
        "supplierItemName" character varying(255),
        "lastPurchaseRate" numeric(20,6),
        "lastPurchaseDate" TIMESTAMP WITH TIME ZONE,
        "leadTimeDays" integer,
        "isDefault" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_supplier_products" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("supplier_products");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_supplier_products_supplier_product"
        ON "supplier_products" ("supplierId", "productId") WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_products_productId"
        ON "supplier_products" ("productId")
    `);
    await foreignKey("supplier_products", "supplierId", "suppliers", "CASCADE");
    await foreignKey("supplier_products", "productId", "products", "CASCADE");

    // ── Batches ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "batches" (${base},
        "productId" uuid NOT NULL,
        "batchNo" character varying(100) NOT NULL,
        "mfgDate" date,
        "expiryDate" date,
        CONSTRAINT "PK_batches" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("batches");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_batches_product_batchNo"
        ON "batches" ("productId", "batchNo") WHERE "deletedAt" IS NULL
    `);
    await foreignKey("batches", "productId", "products", "CASCADE");

    // ── Stock balances: product + warehouse + rack + batch ───────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "stock_balances" (${base},
        "productId" uuid NOT NULL,
        "warehouseId" uuid NOT NULL,
        "locationId" uuid,
        "batchId" uuid,
        "quantity" numeric(20,4) NOT NULL DEFAULT '0',
        CONSTRAINT "PK_stock_balances" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("stock_balances");
    // One row per place. The nullable parts are folded to a fixed id, since
    // two NULLs never collide in a unique index.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_stock_balances_place"
        ON "stock_balances" (
          "productId",
          "warehouseId",
          COALESCE("locationId", '00000000-0000-0000-0000-000000000000'::uuid),
          COALESCE("batchId", '00000000-0000-0000-0000-000000000000'::uuid)
        )
    `);
    await foreignKey("stock_balances", "productId", "products", "CASCADE");
    await foreignKey("stock_balances", "warehouseId", "warehouses", "NO ACTION");
    await foreignKey(
      "stock_balances",
      "locationId",
      "warehouse_locations",
      "NO ACTION",
    );
    await foreignKey("stock_balances", "batchId", "batches", "NO ACTION");

    // ── The stock ledger ──────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TYPE "public"."inventory_movements_type_enum"
        ADD VALUE IF NOT EXISTS 'OPENING_STOCK'
    `);
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
        ADD COLUMN IF NOT EXISTS "warehouseId" uuid,
        ADD COLUMN IF NOT EXISTS "locationId" uuid,
        ADD COLUMN IF NOT EXISTS "batchId" uuid,
        ADD COLUMN IF NOT EXISTS "documentType" character varying(50),
        ADD COLUMN IF NOT EXISTS "documentNo" character varying(50),
        ADD COLUMN IF NOT EXISTS "qtyIn" numeric(20,4) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "qtyOut" numeric(20,4) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "unitCost" numeric(20,6) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "value" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "balanceAfter" numeric(20,4) NOT NULL DEFAULT '0'
    `);
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
        ALTER COLUMN "quantity" TYPE numeric(20,4)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_inventory_movements_product_place_date"
        ON "inventory_movements"
          ("productId", "warehouseId", "locationId", "occurredAt")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_inventory_movements_document"
        ON "inventory_movements" ("documentType", "referenceId")
    `);
    await foreignKey("inventory_movements", "warehouseId", "warehouses", "NO ACTION");
    await foreignKey(
      "inventory_movements",
      "locationId",
      "warehouse_locations",
      "NO ACTION",
    );
    await foreignKey("inventory_movements", "batchId", "batches", "NO ACTION");

    // ── Document numbering ────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "number_series" (${base},
        "documentType" character varying(50) NOT NULL,
        "prefix" character varying(20) NOT NULL,
        "nextNumber" integer NOT NULL DEFAULT 1,
        "padLength" integer NOT NULL DEFAULT 5,
        CONSTRAINT "PK_number_series" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_number_series_tenant_type"
        ON "number_series" (
          COALESCE("tenantId", '00000000-0000-0000-0000-000000000000'::uuid),
          "documentType"
        )
    `);

    // ── Opening stock ─────────────────────────────────────────────────────
    await createEnum("opening_stocks_status_enum", [
      "DRAFT",
      "POSTED",
      "CANCELLED",
    ]);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "opening_stocks" (${base},
        "documentNo" character varying(50) NOT NULL,
        "documentDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "warehouseId" uuid NOT NULL,
        "status" "public"."opening_stocks_status_enum" NOT NULL DEFAULT 'DRAFT',
        "totalValue" numeric(20,2) NOT NULL DEFAULT '0',
        "notes" text,
        "postedAt" TIMESTAMP WITH TIME ZONE,
        "postedByUserId" uuid,
        "cancelledAt" TIMESTAMP WITH TIME ZONE,
        "cancelledByUserId" uuid,
        "cancelReason" text,
        CONSTRAINT "PK_opening_stocks" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("opening_stocks");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_opening_stocks_tenant_documentNo"
        ON "opening_stocks" ("tenantId", "documentNo")
    `);
    await foreignKey("opening_stocks", "warehouseId", "warehouses", "NO ACTION");

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "opening_stock_items" (${base},
        "openingStockId" uuid NOT NULL,
        "productId" uuid NOT NULL,
        "locationId" uuid,
        "unit" character varying(50),
        "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
        "quantity" numeric(20,4) NOT NULL,
        "unitCost" numeric(20,6) NOT NULL,
        "baseQuantity" numeric(20,4) NOT NULL,
        "lineValue" numeric(20,2) NOT NULL,
        "batchNo" character varying(100),
        "mfgDate" date,
        "expiryDate" date,
        "batchId" uuid,
        CONSTRAINT "PK_opening_stock_items" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("opening_stock_items");
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_opening_stock_items_openingStockId"
        ON "opening_stock_items" ("openingStockId")
    `);
    await foreignKey(
      "opening_stock_items",
      "openingStockId",
      "opening_stocks",
      "CASCADE",
    );
    await foreignKey("opening_stock_items", "productId", "products", "NO ACTION");
    await foreignKey(
      "opening_stock_items",
      "locationId",
      "warehouse_locations",
      "NO ACTION",
    );
    await foreignKey("opening_stock_items", "batchId", "batches", "NO ACTION");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "opening_stock_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "opening_stocks"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."opening_stocks_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "number_series"`);

    // `OPENING_STOCK` stays on the movement type: Postgres cannot drop an
    // enum value, and an unused one is harmless.
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_inventory_movements_document"
    `);
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_inventory_movements_product_place_date"
    `);
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
        DROP COLUMN IF EXISTS "balanceAfter",
        DROP COLUMN IF EXISTS "value",
        DROP COLUMN IF EXISTS "unitCost",
        DROP COLUMN IF EXISTS "qtyOut",
        DROP COLUMN IF EXISTS "qtyIn",
        DROP COLUMN IF EXISTS "documentNo",
        DROP COLUMN IF EXISTS "documentType",
        DROP COLUMN IF EXISTS "batchId",
        DROP COLUMN IF EXISTS "locationId",
        DROP COLUMN IF EXISTS "warehouseId"
    `);
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
        ALTER COLUMN "quantity" TYPE numeric(20,2)
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "stock_balances"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "batches"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "supplier_products"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "product_units"`);

    await queryRunner.query(`
      ALTER TABLE "products"
        DROP COLUMN IF EXISTS "averageCost",
        DROP COLUMN IF EXISTS "lastPurchaseRate",
        DROP COLUMN IF EXISTS "defaultLocationId",
        DROP COLUMN IF EXISTS "defaultWarehouseId",
        DROP COLUMN IF EXISTS "maxStock",
        DROP COLUMN IF EXISTS "minStock",
        DROP COLUMN IF EXISTS "reorderQty",
        DROP COLUMN IF EXISTS "trackingType",
        DROP COLUMN IF EXISTS "trackInventory",
        DROP COLUMN IF EXISTS "saleUnit",
        DROP COLUMN IF EXISTS "purchaseUnit"
    `);
    await queryRunner.query(`
      ALTER TABLE "products"
        ALTER COLUMN "quantityOnHand" TYPE numeric(20,2),
        ALTER COLUMN "reorderLevel" TYPE numeric(20,2)
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."products_trackingtype_enum"`,
    );

    await queryRunner.query(`DROP TABLE IF EXISTS "suppliers"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."suppliers_filerstatus_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."suppliers_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."suppliers_type_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "warehouse_locations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "warehouses"`);
  }
}
