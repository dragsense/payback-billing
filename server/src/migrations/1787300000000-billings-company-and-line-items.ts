import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A billing names a **company**, not a person, and a line item can be taxed by
 * any authority rather than only FBR.
 *
 * `recipientUserId` pointed at a user, and the invoice's buyer identity was then
 * reconstructed as "that user's company". With `companyId` the invoice carries
 * the company it actually bills, so the PDF, the Excel backup and every tax
 * submission stop guessing. Anything that still needs the login account — the
 * paid email, the "can't pay your own invoice" check, the client dashboard —
 * hops through `companies.userId`.
 *
 * `isFbrTaxable` becomes `isTaxable` by **rename**, so every existing flag
 * survives; `taxAuthority` then says which authority a taxable line goes to.
 *
 * Also: `collectedByUserId` records who took a payment, `billing_history` gains
 * the status it recorded (it only had a message before), and `billing_backups`
 * remembers the filters a backup was taken with.
 */
export class BillingsCompanyAndLineItems1787300000000
  implements MigrationInterface
{
  name = "BillingsCompanyAndLineItems1787300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── The billed company ────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "companyId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billings"
          ADD CONSTRAINT "FK_billings_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // Data: the recipient's company. Preferring the one their client row points
    // at keeps a business owner who is also a client on the right side; the
    // fallback covers users with a company but no client row.
    await queryRunner.query(`
      UPDATE "billings" b SET "companyId" = cl."companyId"
      FROM "clients" cl
      WHERE cl."userId" = b."recipientUserId"
        AND cl."companyId" IS NOT NULL
        AND cl."deletedAt" IS NULL
        AND b."companyId" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "billings" b SET "companyId" = c."id"
      FROM (
        SELECT DISTINCT ON ("userId") "id", "userId"
        FROM "companies"
        WHERE "deletedAt" IS NULL
        ORDER BY "userId", "createdAt" ASC, "id" ASC
      ) c
      WHERE c."userId" = b."recipientUserId" AND b."companyId" IS NULL
    `);

    // A billing Payback raised against a user who has no company at all — no
    // company profile, no client record — would otherwise be left naming
    // nobody: no "Bill To" on its invoice, no recipient to notify. Such a user
    // is given a minimal buyer company in their own name, so the billing has
    // something to point at. One per user, in the billing's tenant.
    await queryRunner.query(`
      INSERT INTO "companies" ("type", "companyName", "userId", "tenantId")
      SELECT DISTINCT ON (u."id")
             'buyer',
             COALESCE(
               NULLIF(TRIM(u."fullName"), ''),
               NULLIF(TRIM(CONCAT_WS(' ', u."firstName", u."lastName")), ''),
               u."email"
             ),
             u."id",
             b."tenantId"
      FROM "billings" b
      JOIN "users" u ON u."id" = b."recipientUserId"
      WHERE b."companyId" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "companies" c
          WHERE c."userId" = u."id" AND c."deletedAt" IS NULL
        )
      ORDER BY u."id", b."createdAt" ASC
    `);
    await queryRunner.query(`
      UPDATE "billings" b SET "companyId" = c."id"
      FROM (
        SELECT DISTINCT ON ("userId") "id", "userId"
        FROM "companies"
        WHERE "deletedAt" IS NULL
        ORDER BY "userId", "createdAt" ASC, "id" ASC
      ) c
      WHERE c."userId" = b."recipientUserId" AND b."companyId" IS NULL
    `);

    // Payback's line items carried no tenant; a billing's lines belong to the
    // billing's tenant. Left empty, a business reading its own billing would
    // be shown no line items at all — and totals worked out from none.
    await queryRunner.query(`
      UPDATE "billing_line_items" li
      SET "tenantId" = b."tenantId"
      FROM "billings" b
      WHERE b."id" = li."billingId"
        AND li."tenantId" IS DISTINCT FROM b."tenantId"
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billings_companyId"
        ON "billings" ("companyId")
    `);
    // Only now is the recipient column redundant. A billing whose recipient had
    // no company keeps a null `companyId` — nullable by design, and the one step
    // `down()` cannot undo.
    await queryRunner.query(`
      ALTER TABLE "billings"
      DROP CONSTRAINT IF EXISTS "FK_a79b7c242cb204aa7e47c5f8f54"
    `);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "recipientUserId"
    `);

    // ── Who collected a payment ───────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "collectedByUserId" uuid
    `);

    // ── isCashable is gone; it gated a flow that no longer exists ──────────
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "isCashable"
    `);

    // ── Line items: multi-authority ───────────────────────────────────────
    // A RENAME, not drop-and-add: the flag is real data on every existing line.
    // The default flips too — Payback defaulted to true because FBR was the only
    // authority; a line is now taxable only once one is chosen.
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'billing_line_items'
                     AND column_name = 'isFbrTaxable') THEN
          ALTER TABLE "billing_line_items" RENAME COLUMN "isFbrTaxable" TO "isTaxable";
          ALTER TABLE "billing_line_items" ALTER COLUMN "isTaxable" SET DEFAULT false;
        END IF;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_line_items_taxauthority_enum"
          AS ENUM('FBR', 'PRA', 'NONE');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ADD COLUMN IF NOT EXISTS "taxAuthority"
        "public"."billing_line_items_taxauthority_enum" NOT NULL DEFAULT 'NONE'
    `);
    // Every line that was taxable was taxable to FBR, since that was the only
    // authority — so say so rather than leaving them all at NONE.
    await queryRunner.query(`
      UPDATE "billing_line_items" SET "taxAuthority" = 'FBR'
      WHERE "isTaxable" = true AND "taxAuthority" = 'NONE'
    `);

    await queryRunner.query(`
      ALTER TABLE "billing_line_items" ADD COLUMN IF NOT EXISTS "productId" uuid
    `);
    await queryRunner.query(`
      UPDATE "billing_line_items" SET "quantity" = 1 WHERE "quantity" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" ALTER COLUMN "quantity" SET NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billing_line_items_billingId"
        ON "billing_line_items" ("billingId")
    `);

    // ── History records a status, not just a message ───────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_history_status_enum"
          AS ENUM('PENDING', 'PAID', 'PARTIALLY_PAID', 'OVERDUE', 'CANCELLED',
                  'REFUNDED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history"
      ADD COLUMN IF NOT EXISTS "status" "public"."billing_history_status_enum"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history"
      ADD COLUMN IF NOT EXISTS "occurredAt" TIMESTAMP WITH TIME ZONE
    `);
    // Existing rows carry no status of their own, so they take their billing's
    // current one, and `attemptedAt` becomes `occurredAt`.
    await queryRunner.query(`
      UPDATE "billing_history" h SET "status" = b."status"::text::"public"."billing_history_status_enum"
      FROM "billings" b
      WHERE b."id" = h."billingId" AND h."status" IS NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'billing_history' AND column_name = 'attemptedAt') THEN
          UPDATE "billing_history" SET "occurredAt" = "attemptedAt"
          WHERE "occurredAt" IS NULL;
        END IF;
      END $$;
    `);
    // Anything still without a status predates its billing; fall back to PENDING
    // so the column can be NOT NULL.
    await queryRunner.query(`
      UPDATE "billing_history" SET "status" = 'PENDING' WHERE "status" IS NULL
    `);
    await queryRunner.query(`
      DELETE FROM "billing_history" WHERE "billingId" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" ALTER COLUMN "status" SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" ALTER COLUMN "billingId" SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "attemptedAt"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "userId"
    `);

    // ── Backups remember what they covered ────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "billing_backups" ADD COLUMN IF NOT EXISTS "filters" jsonb
    `);
    /**
     * A backup taken from one company's page covers that company only —
     * narrower than `userId`, which spans every company its owner holds.
     */
    await queryRunner.query(`
      ALTER TABLE "billing_backups" ADD COLUMN IF NOT EXISTS "companyId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billing_backups"
          ADD CONSTRAINT "FK_billing_backups_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE SET NULL;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_backups" ALTER COLUMN "filePath" SET DEFAULT ''
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_backups" ALTER COLUMN "fileSize" SET DEFAULT '0'
    `);
  }

  /**
   * Lossy: a billing whose recipient had no company cannot get its recipient
   * back, and `billing_history.userId` is gone for good. Dump before reverting.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_backups" DROP COLUMN IF EXISTS "filters"
    `);

    await queryRunner.query(`
      ALTER TABLE "billing_history"
        ADD COLUMN IF NOT EXISTS "attemptedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "userId" uuid
    `);
    await queryRunner.query(`
      UPDATE "billing_history" SET "attemptedAt" = "occurredAt"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "occurredAt"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "status"
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_history_status_enum"`,
    );
    await queryRunner.query(`
      ALTER TABLE "billing_history" ALTER COLUMN "billingId" DROP NOT NULL
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_billing_line_items_billingId"`);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "productId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "taxAuthority"
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_line_items_taxauthority_enum"`,
    );
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'billing_line_items'
                     AND column_name = 'isTaxable') THEN
          ALTER TABLE "billing_line_items" RENAME COLUMN "isTaxable" TO "isFbrTaxable";
          ALTER TABLE "billing_line_items" ALTER COLUMN "isFbrTaxable" SET DEFAULT true;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "billings"
        ADD COLUMN IF NOT EXISTS "isCashable" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "recipientUserId" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "collectedByUserId"
    `);
    // Recoverable only for billings that kept a company.
    await queryRunner.query(`
      UPDATE "billings" b SET "recipientUserId" = c."userId"
      FROM "companies" c WHERE b."companyId" = c."id"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billings"
          ADD CONSTRAINT "FK_a79b7c242cb204aa7e47c5f8f54"
          FOREIGN KEY ("recipientUserId") REFERENCES "users"("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_billings_companyId"`);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP CONSTRAINT IF EXISTS "FK_billings_companyId"
    `);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "companyId"
    `);
  }
}
