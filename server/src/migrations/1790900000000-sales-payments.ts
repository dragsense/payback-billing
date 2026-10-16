import type { MigrationInterface, QueryRunner } from "typeorm";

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

/**
 * Cash and bank accounts: where the business keeps its money, and which of
 * them a client receipt went into or a supplier payment came out of.
 *
 * One new table, and one nullable column on each of the two payment tables —
 * a receipt or payment made before this names no account, which is what null
 * says.
 */
export class CashAccounts1790100000000 implements MigrationInterface {
  name = "CashAccounts1790100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "cash_accounts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "name" character varying(100) NOT NULL,
        "type" character varying(10) NOT NULL DEFAULT 'CASH',
        "currency" character varying(3) NOT NULL DEFAULT 'PKR',
        "bankName" character varying(100),
        "accountNo" character varying(60),
        "openingBalance" numeric(20,2) NOT NULL DEFAULT '0',
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_cash_accounts" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_cash_accounts_tenantId"
        ON "cash_accounts" ("tenantId")
    `);

    for (const table of ["client_receipts", "supplier_payments"]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "cashAccountId" uuid`,
      );
      // Partial: the book reads one account's rows; most old rows have none.
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_cashAccountId"
          ON "${table}" ("cashAccountId") WHERE "cashAccountId" IS NOT NULL
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ["supplier_payments", "client_receipts"]) {
      await queryRunner.query(`DROP INDEX IF EXISTS "idx_${table}_cashAccountId"`);
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "cashAccountId"`,
      );
    }
    await queryRunner.query(`DROP TABLE IF EXISTS "cash_accounts"`);
  }
}

/** Receipt proofs, payment methods and receipt-owned payment attribution. */
export class ReceiptProofsPaymentMethods1790900000000
  implements MigrationInterface
{
  name = "ReceiptProofsPaymentMethods1790900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const method of [
      "CARD",
      "CHECK",
      "EASYPAISA",
      "JAZZCASH",
      "SADAPAY",
      "NAYAPAY",
      "UPAISA",
      "PAYMAX",
      "OTHER",
    ]) {
      await queryRunner.query(`
        ALTER TYPE "public"."supplier_payments_method_enum"
        ADD VALUE IF NOT EXISTS '${method}'
      `);
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "client_receipt_documents" (
        "client_receipt_id" uuid NOT NULL,
        "document_id" uuid NOT NULL,
        CONSTRAINT "PK_client_receipt_documents"
          PRIMARY KEY ("client_receipt_id", "document_id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_client_receipt_documents_document_id"
        ON "client_receipt_documents" ("document_id")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "client_receipt_documents"
          ADD CONSTRAINT "FK_client_receipt_documents_receipt"
          FOREIGN KEY ("client_receipt_id") REFERENCES "client_receipts"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "client_receipt_documents"
          ADD CONSTRAINT "FK_client_receipt_documents_document"
          FOREIGN KEY ("document_id") REFERENCES "uploaded_files"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "client_receipts"
        ADD COLUMN IF NOT EXISTS "collectedByUserId" uuid
    `);
    await queryRunner.query(`
      UPDATE "client_receipts"
      SET "collectedByUserId" = "postedByUserId"
      WHERE "collectedByUserId" IS NULL AND "postedByUserId" IS NOT NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'billings'
            AND column_name = 'collectedByUserId'
        ) THEN
          UPDATE "billing_history" h
          SET "metadata" = COALESCE(h."metadata", '{}'::jsonb)
            || jsonb_build_object('collectedByUserId', b."collectedByUserId"::text)
          FROM "billings" b
          WHERE h."billingId" = b."id"
            AND h."source" = 'pay'
            AND b."collectedByUserId" IS NOT NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "client_receipts"
        DROP COLUMN IF EXISTS "withholdingTaxAmount"
    `);
    await queryRunner.query(`
      UPDATE "client_receipts"
      SET "unallocatedAmount" = GREATEST(0, "amount" - "allocatedAmount")
      WHERE "status" = 'POSTED'
    `);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "collectedByUserId"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings"
        ADD COLUMN IF NOT EXISTS "collectedByUserId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'billing_history'
            AND column_name = 'metadata'
        ) THEN
          UPDATE "billings" b
          SET "collectedByUserId" = legacy."collectedByUserId"::uuid
          FROM (
            SELECT DISTINCT ON (h."billingId")
              h."billingId",
              h."metadata"->>'collectedByUserId' AS "collectedByUserId"
            FROM "billing_history" h
            WHERE h."source" = 'pay'
              AND h."metadata"->>'collectedByUserId' IS NOT NULL
            ORDER BY h."billingId", h."createdAt" DESC
          ) legacy
          WHERE b."id" = legacy."billingId";
        END IF;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "client_receipts"
        ADD COLUMN IF NOT EXISTS "withholdingTaxAmount"
          numeric(20, 2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      ALTER TABLE "client_receipts" DROP COLUMN IF EXISTS "collectedByUserId"
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "client_receipt_documents"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_client_receipt_documents_document_id"`,
    );
    // PostgreSQL cannot remove enum values without replacing the type. Keep the
    // added values on rollback so existing supplier-payment rows remain valid.
  }
}

export class SalesPayments1790900000000 implements MigrationInterface {
  name = "SalesPayments1790900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new SalesDocuments1789700000000().up(queryRunner);
    await new CashAccounts1790100000000().up(queryRunner);
    await new ReceiptProofsPaymentMethods1790900000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new ReceiptProofsPaymentMethods1790900000000().down(queryRunner);
    await new CashAccounts1790100000000().down(queryRunner);
    await new SalesDocuments1789700000000().down(queryRunner);
  }
}
