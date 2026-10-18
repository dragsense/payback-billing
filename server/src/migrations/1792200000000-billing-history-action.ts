import type { MigrationInterface, QueryRunner } from "typeorm";

const ACTIONS = [
  "CREATED",
  "UPDATED",
  "LINE_ITEMS_UPDATED",
  "NOTES_UPDATED",
  "DOCUMENTS_UPDATED",
  "DUPLICATED",
  "DELETED",
  "RESTORED",
  "EMAIL_SENT",
  "CANCELLED",
  "REFUNDED",
  "FAILED",
  "PAYMENT_RECEIVED",
  "PAYMENT_REVERSED",
  "CREDIT_APPLIED",
  "CREDIT_REMOVED",
  "CREDIT_REFUNDED",
  "TAX_SUBMITTED",
  "TAX_FAILED",
  "TAX_SKIPPED",
];

/**
 * A billing history line records what happened (`action`), not the billing's
 * status at the time — that was the same on nearly every line and said
 * nothing about the event.
 *
 *  - `action` is worked out from each existing line's `source`, including
 *    the sources the old app wrote (`BILLING_CREATED`, `FBR_SUBMITTED`,
 *    `BILLING_STATUS_MANUAL_UPDATE` — a manual payment there).
 *  - The old `status` is kept in `metadata.status`, then the column and its
 *    enum type go.
 */
export class BillingHistoryAction1792200000000 implements MigrationInterface {
  name = "BillingHistoryAction1792200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_history_action_enum"
          AS ENUM(${ACTIONS.map((a) => `'${a}'`).join(", ")});
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history"
      ADD COLUMN IF NOT EXISTS "action" "public"."billing_history_action_enum"
    `);
    await queryRunner.query(`
      UPDATE "billing_history" SET "action" = (CASE
        WHEN "source" IN ('create', 'BILLING_CREATED') THEN 'CREATED'
        WHEN "source" = 'update' AND "message" = 'Line items updated' THEN 'LINE_ITEMS_UPDATED'
        WHEN "source" = 'update' THEN 'UPDATED'
        WHEN "source" = 'notes' THEN 'NOTES_UPDATED'
        WHEN "source" = 'documents' THEN 'DOCUMENTS_UPDATED'
        WHEN "source" = 'duplicate' THEN 'DUPLICATED'
        WHEN "source" = 'delete' THEN 'DELETED'
        WHEN "source" = 'restore' THEN 'RESTORED'
        WHEN "source" = 'email' THEN 'EMAIL_SENT'
        WHEN "source" = 'cancel' THEN 'CANCELLED'
        WHEN "source" = 'refund' THEN 'REFUNDED'
        WHEN "source" = 'fail' THEN 'FAILED'
        WHEN "source" = 'BILLING_STATUS_MANUAL_UPDATE' THEN 'PAYMENT_RECEIVED'
        WHEN "source" = 'receipt'
          AND COALESCE(("metadata"->>'paidAmount')::numeric, 0) < 0 THEN 'PAYMENT_REVERSED'
        WHEN "source" = 'receipt' THEN 'PAYMENT_RECEIVED'
        WHEN "source" = 'credit' AND "message" LIKE '%removed' THEN 'CREDIT_REMOVED'
        WHEN "source" = 'credit' THEN 'CREDIT_APPLIED'
        WHEN "source" = 'pay' THEN 'CREDIT_REFUNDED'
        WHEN "source" ILIKE '%\\_SUBMITTED' THEN 'TAX_SUBMITTED'
        WHEN "source" ILIKE '%\\_FAILED' THEN 'TAX_FAILED'
        WHEN "source" ILIKE '%\\_SKIPPED' THEN 'TAX_SKIPPED'
        ELSE 'UPDATED'
      END)::"public"."billing_history_action_enum",
      "metadata" = COALESCE("metadata", '{}'::jsonb)
        || jsonb_build_object('status', "status"::text)
    `);
    await queryRunner.query(
      `ALTER TABLE "billing_history" ALTER COLUMN "action" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "status"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_history_status_enum"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_history_status_enum"
          AS ENUM('PENDING', 'PAID', 'PARTIALLY_PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billing_history"
      ADD COLUMN IF NOT EXISTS "status" "public"."billing_history_status_enum"
    `);
    await queryRunner.query(`
      UPDATE "billing_history"
      SET "status" = COALESCE("metadata"->>'status', 'PENDING')::"public"."billing_history_status_enum"
    `);
    await queryRunner.query(
      `ALTER TABLE "billing_history" ALTER COLUMN "status" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "action"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_history_action_enum"`,
    );
  }
}
