import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The sales side's own documents: client receipts and the invoices they are
 * set against.
 *
 * New tables, plus defaulted or nullable columns on what is already there —
 * a client's account (opening balance, credit limit, payment terms) and the
 * links from a credit note back to the invoice it returns against. No existing column
 * changes and no existing row is touched.
 */
export class SalesDocuments1789700000000 implements MigrationInterface {
  name = "SalesDocuments1789700000000";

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

    const index = (table: string, name: string, columns: string, unique = false) =>
      queryRunner.query(`
        CREATE ${unique ? "UNIQUE " : ""}INDEX IF NOT EXISTS "${name}"
          ON "${table}" (${columns})
      `);

    /** Every document table: found by tenant, numbered once per tenant, listed by client. */
    const documentIndexes = async (table: string, dateColumn: string) => {
      await index(table, `idx_${table}_tenantId`, `"tenantId"`);
      await index(
        table,
        `uq_${table}_tenant_documentNo`,
        `"tenantId", "documentNo"`,
        true,
      );
      await index(
        table,
        `idx_${table}_company_date`,
        `"companyId", "${dateColumn}"`,
      );
      await foreignKey(table, "companyId", "companies", "NO ACTION");
    };

    // ── A client's account ────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "clients"
        ADD COLUMN IF NOT EXISTS "openingBalance" numeric(20,2) NOT NULL DEFAULT '0',
        ADD COLUMN IF NOT EXISTS "openingBalanceCurrency" character varying(3) NOT NULL DEFAULT 'PKR',
        ADD COLUMN IF NOT EXISTS "creditLimit" numeric(20,2),
        ADD COLUMN IF NOT EXISTS "paymentTermsDays" integer NOT NULL DEFAULT 0
    `);

    // ── What an invoice was made from, and what a credit note returns ─────
    await queryRunner.query(`
      ALTER TABLE "billings"
        ADD COLUMN IF NOT EXISTS "sourceBillingId" uuid,
        ADD COLUMN IF NOT EXISTS "creditAppliedBillingId" uuid,
        ADD COLUMN IF NOT EXISTS "creditAppliedAmount" numeric(20,2) NOT NULL DEFAULT '0'
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
        ADD COLUMN IF NOT EXISTS "sourceLineItemId" uuid
    `);
    // Partial: almost every billing has none of these links.
    for (const column of [
      "sourceBillingId",
      "creditAppliedBillingId",
    ]) {
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_billings_${column}"
          ON "billings" ("${column}") WHERE "${column}" IS NOT NULL
      `);
    }
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billing_line_items_sourceLineItemId"
        ON "billing_line_items" ("sourceLineItemId") WHERE "sourceLineItemId" IS NOT NULL
    `);

    // ── Client receipts ───────────────────────────────────────────────────
    await createEnum("client_receipts_status_enum", [
      "DRAFT",
      "POSTED",
      "CANCELLED",
    ]);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "client_receipts" (${base},
        "documentNo" character varying(50) NOT NULL,
        "companyId" uuid NOT NULL,
        "currency" character varying(3) NOT NULL DEFAULT 'PKR',
        "conversionRate" numeric(18,6),
        "receiptDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "method" character varying(30) NOT NULL DEFAULT 'CASH',
        "chequeNo" character varying(50),
        "chequeDate" date,
        "reference" character varying(100),
        "amount" numeric(20,2) NOT NULL DEFAULT '0',
        "withholdingTaxAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "allocatedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "unallocatedAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "status" "public"."client_receipts_status_enum" NOT NULL DEFAULT 'DRAFT',
        "notes" text,
        "postedAt" TIMESTAMP WITH TIME ZONE,
        "postedByUserId" uuid,
        "cancelledAt" TIMESTAMP WITH TIME ZONE,
        "cancelledByUserId" uuid,
        "cancelReason" text,
        CONSTRAINT "PK_client_receipts" PRIMARY KEY ("id")
      )
    `);
    await documentIndexes("client_receipts", "receiptDate");

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "client_receipt_allocations" (${base},
        "clientReceiptId" uuid NOT NULL,
        "billingId" uuid NOT NULL,
        "amount" numeric(20,2) NOT NULL,
        CONSTRAINT "PK_client_receipt_allocations" PRIMARY KEY ("id")
      )
    `);
    await index(
      "client_receipt_allocations",
      "idx_client_receipt_allocations_tenantId",
      `"tenantId"`,
    );
    await index(
      "client_receipt_allocations",
      "idx_client_receipt_allocations_receiptId",
      `"clientReceiptId"`,
    );
    await index(
      "client_receipt_allocations",
      "idx_client_receipt_allocations_billingId",
      `"billingId"`,
    );
    await foreignKey(
      "client_receipt_allocations",
      "clientReceiptId",
      "client_receipts",
      "CASCADE",
    );
    await foreignKey(
      "client_receipt_allocations",
      "billingId",
      "billings",
      "NO ACTION",
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      "client_receipt_allocations",
      "client_receipts",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
    for (const name of [
      "client_receipts_status_enum",
    ]) {
      await queryRunner.query(`DROP TYPE IF EXISTS "public"."${name}"`);
    }
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
        DROP COLUMN IF EXISTS "sourceLineItemId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billings"
        DROP COLUMN IF EXISTS "creditAppliedAmount",
        DROP COLUMN IF EXISTS "creditAppliedBillingId",
        DROP COLUMN IF EXISTS "sourceBillingId"
    `);
    await queryRunner.query(`
      ALTER TABLE "clients"
        DROP COLUMN IF EXISTS "paymentTermsDays",
        DROP COLUMN IF EXISTS "creditLimit",
        DROP COLUMN IF EXISTS "openingBalanceCurrency",
        DROP COLUMN IF EXISTS "openingBalance"
    `);
  }
}
