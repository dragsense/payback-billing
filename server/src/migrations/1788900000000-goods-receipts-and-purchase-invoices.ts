import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Buying: goods receipts (GRN), and the old `purchases` table grown into the
 * purchase invoice — which doubles as the combined "purchase bill" for a
 * business that does not receive goods separately.
 *
 * `purchases` held no real data (it had no screen), so it is reshaped in
 * place rather than replaced: its PENDING / RECEIVED / CANCELLED statuses
 * become DRAFT / POSTED / CANCELLED, the free-text supplier name gives way to
 * a real supplier, and the lines gain units, discount, tax and batch details.
 * Billing tables are not touched.
 *
 * Also the input tax register's table: one row per posted purchase invoice.
 */
export class GoodsReceiptsAndPurchaseInvoices1788900000000
  implements MigrationInterface
{
  name = "GoodsReceiptsAndPurchaseInvoices1788900000000";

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

    // ── Goods receipts ────────────────────────────────────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."goods_receipts_status_enum"
          AS ENUM('DRAFT', 'POSTED', 'CANCELLED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "goods_receipts" (${base},
        "documentNo" character varying(50) NOT NULL,
        "documentDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "supplierId" uuid NOT NULL,
        "warehouseId" uuid NOT NULL,
        "supplierChallanNo" character varying(100),
        "receivedBy" character varying(255),
        "status" "public"."goods_receipts_status_enum" NOT NULL DEFAULT 'DRAFT',
        "notes" text,
        "postedAt" TIMESTAMP WITH TIME ZONE,
        "postedByUserId" uuid,
        "cancelledAt" TIMESTAMP WITH TIME ZONE,
        "cancelledByUserId" uuid,
        "cancelReason" text,
        CONSTRAINT "PK_goods_receipts" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("goods_receipts");
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_goods_receipts_tenant_documentNo"
        ON "goods_receipts" ("tenantId", "documentNo")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_goods_receipts_supplierId"
        ON "goods_receipts" ("supplierId")
    `);
    await foreignKey("goods_receipts", "supplierId", "suppliers", "NO ACTION");
    await foreignKey("goods_receipts", "warehouseId", "warehouses", "NO ACTION");

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "goods_receipt_items" (${base},
        "goodsReceiptId" uuid NOT NULL,
        "productId" uuid NOT NULL,
        "locationId" uuid,
        "unit" character varying(50),
        "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
        "orderedQty" numeric(20,4),
        "receivedQty" numeric(20,4) NOT NULL,
        "acceptedQty" numeric(20,4) NOT NULL,
        "rejectedQty" numeric(20,4) NOT NULL DEFAULT '0',
        "rejectReason" character varying(500),
        "unitCost" numeric(20,6) NOT NULL DEFAULT '0',
        "invoicedQty" numeric(20,4) NOT NULL DEFAULT '0',
        "batchNo" character varying(100),
        "mfgDate" date,
        "expiryDate" date,
        "batchId" uuid,
        CONSTRAINT "PK_goods_receipt_items" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("goods_receipt_items");
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_goods_receipt_items_goodsReceiptId"
        ON "goods_receipt_items" ("goodsReceiptId")
    `);
    await foreignKey(
      "goods_receipt_items",
      "goodsReceiptId",
      "goods_receipts",
      "CASCADE",
    );
    await foreignKey("goods_receipt_items", "productId", "products", "NO ACTION");
    await foreignKey(
      "goods_receipt_items",
      "locationId",
      "warehouse_locations",
      "NO ACTION",
    );
    await foreignKey("goods_receipt_items", "batchId", "batches", "NO ACTION");

    // ── Purchases → purchase invoices ─────────────────────────────────────
    // Only while the old labels are still there, so a re-run does nothing.
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1 FROM pg_enum e
          JOIN pg_type t ON t.oid = e.enumtypid
          WHERE t.typname = 'purchases_status_enum' AND e.enumlabel = 'PENDING'
        ) THEN
          ALTER TYPE "public"."purchases_status_enum"
            RENAME TO "purchases_status_enum_old";
          CREATE TYPE "public"."purchases_status_enum"
            AS ENUM('DRAFT', 'POSTED', 'CANCELLED');
          ALTER TABLE "purchases" ALTER COLUMN "status" DROP DEFAULT;
          ALTER TABLE "purchases" ALTER COLUMN "status"
            TYPE "public"."purchases_status_enum"
            USING (CASE "status"::text
              WHEN 'PENDING' THEN 'DRAFT'
              WHEN 'RECEIVED' THEN 'POSTED'
              ELSE 'CANCELLED'
            END)::"public"."purchases_status_enum";
          ALTER TABLE "purchases" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
          DROP TYPE "public"."purchases_status_enum_old";
        END IF;
      END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases"
        ADD COLUMN IF NOT EXISTS "documentNo" character varying(50),
        ADD COLUMN IF NOT EXISTS "supplierId" uuid,
        ADD COLUMN IF NOT EXISTS "supplierInvoiceNo" character varying(100),
        ADD COLUMN IF NOT EXISTS "supplierInvoiceDate" date,
        ADD COLUMN IF NOT EXISTS "supplierNtn" character varying(20),
        ADD COLUMN IF NOT EXISTS "supplierStrn" character varying(20),
        ADD COLUMN IF NOT EXISTS "dueDate" date,
        ADD COLUMN IF NOT EXISTS "warehouseId" uuid,
        ADD COLUMN IF NOT EXISTS "receivesStock" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "subtotal" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "furtherTaxRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "furtherTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "paidAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "postedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "postedByUserId" uuid,
        ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "cancelledByUserId" uuid,
        ADD COLUMN IF NOT EXISTS "cancelReason" text
    `);
    // Any row left from the old shape gets a number so the column can be required.
    await queryRunner.query(`
      UPDATE "purchases"
      SET "documentNo" = 'PI-OLD-' || left("id"::text, 8)
      WHERE "documentNo" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases" ALTER COLUMN "documentNo" SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases"
        DROP COLUMN IF EXISTS "supplierName",
        DROP COLUMN IF EXISTS "reference"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_purchases_tenant_documentNo"
        ON "purchases" ("tenantId", "documentNo")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchases_supplierId"
        ON "purchases" ("supplierId")
    `);
    await foreignKey("purchases", "supplierId", "suppliers", "NO ACTION");
    await foreignKey("purchases", "warehouseId", "warehouses", "NO ACTION");

    await queryRunner.query(`
      ALTER TABLE "purchase_items"
        ADD COLUMN IF NOT EXISTS "goodsReceiptItemId" uuid,
        ADD COLUMN IF NOT EXISTS "locationId" uuid,
        ADD COLUMN IF NOT EXISTS "unit" character varying(50),
        ADD COLUMN IF NOT EXISTS "unitFactor" numeric(20,6) NOT NULL DEFAULT '1',
        ADD COLUMN IF NOT EXISTS "discountPercent" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "taxRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "retailPrice" numeric(20,6),
        ADD COLUMN IF NOT EXISTS "lineSubtotal" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "taxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "lineTotal" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "batchNo" character varying(100),
        ADD COLUMN IF NOT EXISTS "mfgDate" date,
        ADD COLUMN IF NOT EXISTS "expiryDate" date,
        ADD COLUMN IF NOT EXISTS "batchId" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_items"
        ALTER COLUMN "quantity" TYPE numeric(20,4),
        ALTER COLUMN "unitCost" TYPE numeric(20,6)
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'purchase_items' AND column_name = 'totalCost'
        ) THEN
          UPDATE "purchase_items"
            SET "lineSubtotal" = "totalCost", "lineTotal" = "totalCost";
          ALTER TABLE "purchase_items" DROP COLUMN "totalCost";
        END IF;
      END $$;
    `);
    await foreignKey(
      "purchase_items",
      "goodsReceiptItemId",
      "goods_receipt_items",
      "NO ACTION",
    );
    await foreignKey(
      "purchase_items",
      "locationId",
      "warehouse_locations",
      "NO ACTION",
    );
    await foreignKey("purchase_items", "batchId", "batches", "NO ACTION");

    // ── Input tax register ────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "input_tax_records" (${base},
        "purchaseId" uuid NOT NULL,
        "supplierId" uuid,
        "supplierNtn" character varying(20),
        "supplierStrn" character varying(20),
        "supplierInvoiceNo" character varying(100),
        "supplierInvoiceDate" date,
        "value" numeric(20,2) NOT NULL DEFAULT '0',
        "salesTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "furtherTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "taxPeriod" character varying(7) NOT NULL,
        "isClaimed" boolean NOT NULL DEFAULT false,
        "isFbrMatched" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_input_tax_records" PRIMARY KEY ("id")
      )
    `);
    await tenantIndex("input_tax_records");
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_input_tax_records_tenant_period"
        ON "input_tax_records" ("tenantId", "taxPeriod")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_input_tax_records_purchaseId"
        ON "input_tax_records" ("purchaseId")
    `);
    await foreignKey("input_tax_records", "purchaseId", "purchases", "CASCADE");
    await foreignKey("input_tax_records", "supplierId", "suppliers", "SET NULL");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "input_tax_records"`);

    // The purchase tables keep their new shape: the columns and statuses they
    // had before carried no data worth restoring, and the goods-receipt link
    // is all that has to go for the tables below to be dropped.
    await queryRunner.query(`
      ALTER TABLE "purchase_items"
        DROP CONSTRAINT IF EXISTS "FK_purchase_items_goodsReceiptItemId"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_items" DROP COLUMN IF EXISTS "goodsReceiptItemId"
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "goods_receipt_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "goods_receipts"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."goods_receipts_status_enum"`,
    );
  }
}
