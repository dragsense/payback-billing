import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Buying: the old `purchases` table grown into the purchase bill — an
 * invoice from the supplier that puts its goods into stock when posted.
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
    // A purchase return writes a negative line in the register, with or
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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "input_tax_records"`);

    // The purchase tables keep their new shape: the columns and statuses they
    // had before carried no data worth restoring.
  }
}

/**
 * Paying suppliers: a payment, and the purchase invoices it is set against.
 *
 * A payment settles `amount` plus the income tax withheld from it; whatever is
 * not allocated to an invoice stays on the payment as an advance. New tables
 * only — nothing existing changes.
 */
export class SupplierPayments1789000000000 implements MigrationInterface {
  name = "SupplierPayments1789000000000";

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
      onDelete: "CASCADE" | "NO ACTION",
    ) =>
      queryRunner.query(`
        DO $$ BEGIN
          ALTER TABLE "${table}"
            ADD CONSTRAINT "FK_${table}_${column}"
            FOREIGN KEY ("${column}") REFERENCES "${target}"("id")
            ON DELETE ${onDelete} ON UPDATE NO ACTION;
        EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      `);

    await createEnum("supplier_payments_method_enum", [
      "CASH",
      "CHEQUE",
      "BANK_TRANSFER",
      "ONLINE",
    ]);
    await createEnum("supplier_payments_status_enum", [
      "DRAFT",
      "POSTED",
      "CANCELLED",
    ]);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_payments" (${base},
        "documentNo" character varying(50) NOT NULL,
        "supplierId" uuid NOT NULL,
        "paymentDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "method" "public"."supplier_payments_method_enum" NOT NULL DEFAULT 'CASH',
        "chequeNo" character varying(50),
        "chequeDate" date,
        "reference" character varying(100),
        "amount" numeric(20,2) NOT NULL DEFAULT '0',
        "withholdingTaxRate" numeric(5,2) NOT NULL DEFAULT '0',
        "withholdingTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "allocatedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "unallocatedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "status" "public"."supplier_payments_status_enum" NOT NULL DEFAULT 'DRAFT',
        "notes" text,
        "postedAt" TIMESTAMP WITH TIME ZONE,
        "postedByUserId" uuid,
        "cancelledAt" TIMESTAMP WITH TIME ZONE,
        "cancelledByUserId" uuid,
        "cancelReason" text,
        CONSTRAINT "PK_supplier_payments" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_payments_tenantId"
        ON "supplier_payments" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_supplier_payments_tenant_documentNo"
        ON "supplier_payments" ("tenantId", "documentNo")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_payments_supplier_date"
        ON "supplier_payments" ("supplierId", "paymentDate")
    `);
    await foreignKey("supplier_payments", "supplierId", "suppliers", "NO ACTION");

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_payment_allocations" (${base},
        "supplierPaymentId" uuid NOT NULL,
        "purchaseId" uuid NOT NULL,
        "amount" numeric(20,2) NOT NULL,
        CONSTRAINT "PK_supplier_payment_allocations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_payment_allocations_tenantId"
        ON "supplier_payment_allocations" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_payment_allocations_paymentId"
        ON "supplier_payment_allocations" ("supplierPaymentId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_supplier_payment_allocations_purchaseId"
        ON "supplier_payment_allocations" ("purchaseId")
    `);
    await foreignKey(
      "supplier_payment_allocations",
      "supplierPaymentId",
      "supplier_payments",
      "CASCADE",
    );
    await foreignKey(
      "supplier_payment_allocations",
      "purchaseId",
      "purchases",
      "NO ACTION",
    );

    // The ledger and the aging read posted invoices by supplier and date.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchases_supplier_date"
        ON "purchases" ("supplierId", "purchaseDate")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchases_supplier_date"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "supplier_payment_allocations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "supplier_payments"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."supplier_payments_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."supplier_payments_method_enum"`,
    );
  }
}

/**
 * Purchasing documents say what currency they are in, the way a billing does:
 * a currency, and its rate to PKR when it is not PKR.
 *
 * Two nullable-or-defaulted columns on three tables, and the currency of a
 * supplier's opening balance. Rows written before this were all entered as
 * plain amounts, so they take the default.
 */
export class PurchasingCurrency1789400000000 implements MigrationInterface {
  name = "PurchasingCurrency1789400000000";

  private readonly tables = [
    "purchases",
    "purchase_returns",
    "supplier_payments",
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of this.tables) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "currency" character varying(3) NOT NULL DEFAULT 'PKR'
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "conversionRate" numeric(18,6)
      `);
    }
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        ADD COLUMN IF NOT EXISTS "openingBalanceCurrency" character varying(3) NOT NULL DEFAULT 'PKR'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers" DROP COLUMN IF EXISTS "openingBalanceCurrency"
    `);
    for (const table of this.tables) {
      await queryRunner.query(`
        ALTER TABLE "${table}" DROP COLUMN IF EXISTS "conversionRate"
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}" DROP COLUMN IF EXISTS "currency"
      `);
    }
  }
}

/**
 * The taxes a supplier's invoice can carry besides sales tax and further tax:
 * extra tax and federal excise duty, and — where the business is a
 * withholding agent — the part of the sales tax it keeps back from the
 * supplier to deposit itself.
 *
 * Defaulted columns on the purchase invoice and on its input tax record. An
 * invoice saved before this has none of them, which is what zero says.
 */
export class PurchaseTaxes1789900000000 implements MigrationInterface {
  name = "PurchaseTaxes1789900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchases"
        ADD COLUMN IF NOT EXISTS "extraTaxRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "extraTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldRate" numeric(5,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldAmount" numeric(20,2) NOT NULL DEFAULT '0'
    `);
    await queryRunner.query(`
      ALTER TABLE "input_tax_records"
        ADD COLUMN IF NOT EXISTS "extraTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "fedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "salesTaxWithheldAmount" numeric(20,2) NOT NULL DEFAULT '0'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "input_tax_records"
        DROP COLUMN IF EXISTS "salesTaxWithheldAmount",
        DROP COLUMN IF EXISTS "fedAmount",
        DROP COLUMN IF EXISTS "extraTaxAmount"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchases"
        DROP COLUMN IF EXISTS "salesTaxWithheldAmount",
        DROP COLUMN IF EXISTS "salesTaxWithheldRate",
        DROP COLUMN IF EXISTS "fedAmount",
        DROP COLUMN IF EXISTS "fedRate",
        DROP COLUMN IF EXISTS "extraTaxAmount",
        DROP COLUMN IF EXISTS "extraTaxRate"
    `);
  }
}

export class InputTaxAuthorityMatchName1790600000000
  implements MigrationInterface
{
  name = "InputTaxAuthorityMatchName1790600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn("input_tax_records", "isFbrMatched")) {
      await queryRunner.renameColumn(
        "input_tax_records",
        "isFbrMatched",
        "isMatchedWithTaxAuthority",
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (
      await queryRunner.hasColumn(
        "input_tax_records",
        "isMatchedWithTaxAuthority",
      )
    ) {
      await queryRunner.renameColumn(
        "input_tax_records",
        "isMatchedWithTaxAuthority",
        "isFbrMatched",
      );
    }
  }
}

export class SupplierTaxAuthorities1790700000000
  implements MigrationInterface
{
  name = "SupplierTaxAuthorities1790700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        ADD COLUMN IF NOT EXISTS "registeredWith" text[] NOT NULL DEFAULT '{}'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        DROP COLUMN IF EXISTS "registeredWith"
    `);
  }
}

export class RemoveSupplierSalesTaxRegistration1790800000000
  implements MigrationInterface
{
  name = "RemoveSupplierSalesTaxRegistration1790800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        DROP COLUMN IF EXISTS "isSalesTaxRegistered"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "suppliers"
        ADD COLUMN IF NOT EXISTS "isSalesTaxRegistered" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      UPDATE "suppliers"
        SET "isSalesTaxRegistered" = cardinality("registeredWith") > 0
    `);
  }
}

export class PurchasingSuppliers1790800000000 implements MigrationInterface {
  name = "PurchasingSuppliers1790800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new GoodsReceiptsAndPurchaseInvoices1788900000000().up(queryRunner);
    await new SupplierPayments1789000000000().up(queryRunner);
    await new PurchasingCurrency1789400000000().up(queryRunner);
    await new PurchaseTaxes1789900000000().up(queryRunner);
    await new InputTaxAuthorityMatchName1790600000000().up(queryRunner);
    await new SupplierTaxAuthorities1790700000000().up(queryRunner);
    await new RemoveSupplierSalesTaxRegistration1790800000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new RemoveSupplierSalesTaxRegistration1790800000000().down(queryRunner);
    await new SupplierTaxAuthorities1790700000000().down(queryRunner);
    await new InputTaxAuthorityMatchName1790600000000().down(queryRunner);
    await new PurchaseTaxes1789900000000().down(queryRunner);
    await new PurchasingCurrency1789400000000().down(queryRunner);
    await new SupplierPayments1789000000000().down(queryRunner);
    await new GoodsReceiptsAndPurchaseInvoices1788900000000().down(queryRunner);
  }
}
