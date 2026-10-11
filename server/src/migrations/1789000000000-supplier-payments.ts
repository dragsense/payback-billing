import { MigrationInterface, QueryRunner } from "typeorm";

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
