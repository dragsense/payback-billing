import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Brings `billing_history` to the shape `BillingHistoryEntity` writes.
 *
 * The initial migration created a legacy `billing_history` (userId, source,
 * message, metadata, attemptedAt) with no `status` / `occurredAt`, so on
 * databases carrying that table `BillingHistory1784900000000` left it
 * untouched — every history append (send-email, pay, …) then failed with
 * `column "status" of relation "billing_history" does not exist`.
 *
 * Written additively so it is a no-op where the table is already correct.
 */
export class BillingHistoryStatusColumns1786200000000
  implements MigrationInterface
{
  name = "BillingHistoryStatusColumns1786200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_type t
                    JOIN pg_namespace n ON n.oid = t.typnamespace
                    WHERE t.typname = 'billing_history_status_enum'
                      AND n.nspname = 'public'
                ) THEN
                    CREATE TYPE "public"."billing_history_status_enum" AS ENUM(
                        'PENDING', 'PAID', 'PARTIALLY_PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED', 'FAILED'
                    );
                END IF;
            END $$
        `);

    await queryRunner.query(`
            ALTER TABLE "billing_history"
            ADD COLUMN IF NOT EXISTS "status" "public"."billing_history_status_enum",
            ADD COLUMN IF NOT EXISTS "source" character varying(100),
            ADD COLUMN IF NOT EXISTS "message" character varying(255),
            ADD COLUMN IF NOT EXISTS "metadata" jsonb,
            ADD COLUMN IF NOT EXISTS "occurredAt" TIMESTAMP WITH TIME ZONE
        `);

    // Legacy rows predate both columns — `attemptedAt` was the event time.
    await queryRunner.query(`
            UPDATE "billing_history"
            SET "occurredAt" = COALESCE("occurredAt", "attemptedAt", "createdAt")
            WHERE "occurredAt" IS NULL
        `);
    await queryRunner.query(`
            UPDATE "billing_history" SET "status" = 'PENDING' WHERE "status" IS NULL
        `);
    await queryRunner.query(`
            UPDATE "billing_history" SET "source" = 'system' WHERE "source" IS NULL
        `);

    await queryRunner.query(`
            ALTER TABLE "billing_history"
            ALTER COLUMN "status" SET NOT NULL,
            ALTER COLUMN "source" SET NOT NULL
        `);

    await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "IDX_billing_history_billingId" ON "billing_history" ("billingId")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_billing_history_billingId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "occurredAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billing_history" DROP COLUMN IF EXISTS "status"`,
    );
  }
}
