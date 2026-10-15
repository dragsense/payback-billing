import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Subscriptions gain trial periods, an explicit assignment status and
 * per-authority integration entitlement, and shed the FBR-only flags.
 *
 * `isActive` becomes `status`, because an assignment is more than on/off — it can
 * be trialling, suspended or expired. `accessUntil` records the period already
 * paid for, so access does not stop the moment a renewal is late. A plan's
 * `integrationTypes` is what entitles a business to enable FBR or PRA, replacing
 * the single `sendBillingsToFBR` boolean.
 *
 * `businesses.includeFeatures` / `excludeFeatures` are per-business overrides on
 * top of the plan's feature list. They are added **after** the features enum is
 * rebuilt, since they use it — added before, they would depend on the renamed
 * `_old` type and block its drop.
 */
export class Subscriptions1787400000000 implements MigrationInterface {
  name = "Subscriptions1787400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Plan entitlement ──────────────────────────────────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."subscriptions_integrationtypes_enum" AS ENUM('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "integrationTypes"
        "public"."subscriptions_integrationtypes_enum" array NOT NULL DEFAULT '{}'
    `);
    // A plan that filed to FBR is entitled to the FBR integration.
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'subscriptions'
                     AND column_name = 'sendBillingsToFBR') THEN
          UPDATE "subscriptions" SET "integrationTypes" = ARRAY['FBR']::"public"."subscriptions_integrationtypes_enum"[]
          WHERE "sendBillingsToFBR" = true;
        END IF;
      END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "sendBillingsToFBR"
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "signupFee"
    `);

    // ── Assignment status + trial + paid-through ───────────────────────────
    for (const table of ["business_subscriptions", "client_clientSubscriptions"]) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "status" character varying(20) NOT NULL DEFAULT 'ACTIVE',
          ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP WITH TIME ZONE,
          ADD COLUMN IF NOT EXISTS "accessUntil" TIMESTAMP WITH TIME ZONE
      `);
      // Carry the boolean across before it goes. A subscription Payback had
      // switched off is one that ended, so it becomes CANCELLED — a status the
      // app has. (There is no INACTIVE: written here, it would show up in the
      // UI as a status nothing knows how to name or act on.)
      await queryRunner.query(`
        DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_name = '${table}' AND column_name = 'isActive') THEN
            UPDATE "${table}"
            SET "status" = CASE WHEN "isActive" THEN 'ACTIVE' ELSE 'CANCELLED' END;
          END IF;
        END $$;
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}" DROP COLUMN IF EXISTS "isActive"
      `);

      // Portal access is now decided by `accessUntil` (the period already paid
      // for), which Payback never stored — there, an active subscription was
      // simply open. Left empty, every migrated subscription would read as
      // lapsed and its business as "not active". The paid-through date is
      // recovered from the subscription's own billing schedule: the next run
      // of its active schedule is when the current period ends.
      await queryRunner.query(`
        UPDATE "${table}" sub
        SET "accessUntil" = sched."nextRunDate"
        FROM (
          SELECT s."entityId", MAX(s."nextRunDate") AS "nextRunDate"
          FROM "schedules" s
          WHERE s."status"::text = 'active'
            AND s."nextRunDate" IS NOT NULL
            AND s."deletedAt" IS NULL
          GROUP BY s."entityId"
        ) sched
        WHERE sched."entityId" = sub."id"::text
          AND sub."status" = 'ACTIVE'
          AND sub."accessUntil" IS NULL
      `);
    }

    // One live subscription per business.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_subscriptions_businessId"
        ON "business_subscriptions" ("businessId") WHERE "deletedAt" IS NULL
    `);

    // ── Client plans ──────────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
      ADD COLUMN IF NOT EXISTS "trialPeriod" integer
    `);
    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
        DROP COLUMN IF EXISTS "annualFee",
        DROP COLUMN IF EXISTS "sendBillingsToFBR",
        DROP COLUMN IF EXISTS "accessHours"
    `);

    // ── Plan tax rates become percentages ─────────────────────────────────
    // They were free text, so the value had to be parsed every time an invoice
    // was raised. Now they are numeric(5,2) percentages like a billing's, and
    // `fedPayable` join them. Anything unparseable becomes null
    // rather than 0, so "not set" stays distinct from "zero".
    for (const table of ["subscriptions", "clientSubscriptions"]) {
      for (const column of ["extraTax", "furtherTax", "stWithheldAtSource"]) {
        await queryRunner.query(`
          ALTER TABLE "${table}" ALTER COLUMN "${column}" DROP DEFAULT
        `);
        await queryRunner.query(`
          ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE numeric(5,2)
          USING LEAST(
            NULLIF(regexp_replace(COALESCE("${column}"::text, ''), '[^0-9.]', '', 'g'), '')::numeric,
            100
          )
        `);
      }
      await queryRunner.query(`
        ALTER TABLE "${table}"
          ADD COLUMN IF NOT EXISTS "fedPayable" numeric(5,2)
      `);
    }

    // ── Feature list loses 'chat', gains 'products' ───────────────────────
    await queryRunner.query(`
      ALTER TYPE "public"."subscriptions_features_enum"
        RENAME TO "subscriptions_features_enum_old"
    `);
    await queryRunner.query(`
      CREATE TYPE "public"."subscriptions_features_enum"
        AS ENUM('roles', 'customization', 'clientSubscriptions', 'staff', 'products')
    `);
    // Drop 'chat' from stored arrays first, or the cast below fails.
    await queryRunner.query(`
      UPDATE "subscriptions"
      SET "features" = array_remove("features", 'chat'::"public"."subscriptions_features_enum_old")
      WHERE 'chat' = ANY("features"::text[])
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions" ALTER COLUMN "features"
        TYPE "public"."subscriptions_features_enum"[]
        USING "features"::"text"[]::"public"."subscriptions_features_enum"[]
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."subscriptions_features_enum_old"`,
    );

    /**
     * The per-business overrides live in their own table, not on `businesses`:
     * `businesses` belongs to `common/base`, and a module-level concern cannot
     * be reached from there. One row per business, created on first override.
     *
     * Only now — the columns use the enum rebuilt above.
     */
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "business_features" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "businessId" uuid NOT NULL,
        "includeFeatures" "public"."subscriptions_features_enum" array NOT NULL DEFAULT '{}',
        "excludeFeatures" "public"."subscriptions_features_enum" array NOT NULL DEFAULT '{}',
        CONSTRAINT "PK_business_features" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_features_businessId"
        ON "business_features" ("businessId")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_features"
          ADD CONSTRAINT "FK_business_features_businessId"
          FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
          ON DELETE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    /**
     * No backfill: these two columns were only ever added by this migration, so
     * no database that reaches this point has them. The drop is kept for a dev
     * database that ran an earlier version of this file.
     */
    await queryRunner.query(`
      ALTER TABLE "businesses"
        DROP COLUMN IF EXISTS "includeFeatures",
        DROP COLUMN IF EXISTS "excludeFeatures"
    `);

    /**
     * Whether the business may be used at all — distinct from its owner's
     * `users.isActive`, which blocks only that one login.
     */
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."businesses_status_enum" AS ENUM('active', 'suspended');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "status" "public"."businesses_status_enum"
        NOT NULL DEFAULT 'active'
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_business_status"
        ON "businesses" ("status")
    `);

    // ── Integrations follow the subscription ──────────────────────────────
    // The integrations migration gave every business that filed with FBR an
    // FBR integration, before plans and assignment status existed in their new
    // form. Two things are settled here, now that they do.
    //
    // 1. Entitlement. A business that already filed with FBR keeps the right
    //    to: the plan it is subscribed to gains FBR if it did not carry it.
    await queryRunner.query(`
      UPDATE "subscriptions" s
      SET "integrationTypes" = array_append(
            s."integrationTypes",
            'FBR'::"public"."subscriptions_integrationtypes_enum"
          )
      WHERE NOT ('FBR' = ANY(s."integrationTypes"::text[]))
        AND EXISTS (
          SELECT 1
          FROM "business_subscriptions" bs
          JOIN "business_integrations" bi
            ON bi."businessId" = bs."businessId"
           AND bi."type"::text = 'FBR'
           AND bi."deletedAt" IS NULL
          WHERE bs."subscriptionId" = s."id"
            AND bs."deletedAt" IS NULL
        )
    `);

    // 2. On / off. An integration is enabled exactly when its business holds
    //    an ACTIVE subscription to a plan that includes its type — the same
    //    rule the app applies whenever a subscription changes (`syncWithPlan`).
    await queryRunner.query(`
      UPDATE "business_integrations" bi
      SET "isEnabled" = EXISTS (
        SELECT 1
        FROM "business_subscriptions" bs
        JOIN "subscriptions" s ON s."id" = bs."subscriptionId"
        WHERE bs."businessId" = bi."businessId"
          AND bs."status" = 'ACTIVE'
          AND bs."deletedAt" IS NULL
          AND bi."type"::text = ANY(s."integrationTypes"::text[])
      )
    `);
  }

  /** Lossy: `signupFee`, `annualFee` and `accessHours` values are gone. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_business_status"`);
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "status"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."businesses_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "business_features"`);

    await queryRunner.query(`
      ALTER TYPE "public"."subscriptions_features_enum"
        RENAME TO "subscriptions_features_enum_new"
    `);
    await queryRunner.query(`
      CREATE TYPE "public"."subscriptions_features_enum"
        AS ENUM('roles', 'chat', 'customization', 'clientSubscriptions', 'staff')
    `);
    // Drop 'products' from stored arrays first, or the cast below fails.
    await queryRunner.query(`
      UPDATE "subscriptions"
      SET "features" = array_remove("features", 'products'::"public"."subscriptions_features_enum_new")
      WHERE 'products' = ANY("features"::text[])
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions" ALTER COLUMN "features"
        TYPE "public"."subscriptions_features_enum"[]
        USING "features"::"text"[]::"public"."subscriptions_features_enum"[]
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."subscriptions_features_enum_new"`,
    );

    for (const table of ["subscriptions", "clientSubscriptions"]) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
          DROP COLUMN IF EXISTS "fedPayable"
      `);
      for (const column of ["extraTax", "furtherTax", "stWithheldAtSource"]) {
        await queryRunner.query(`
          ALTER TABLE "${table}" ALTER COLUMN "${column}"
          TYPE character varying(50) USING "${column}"::character varying
        `);
      }
    }

    await queryRunner.query(`
      ALTER TABLE "clientSubscriptions"
        DROP COLUMN IF EXISTS "trialPeriod",
        ADD COLUMN IF NOT EXISTS "annualFee" numeric(20,2),
        ADD COLUMN IF NOT EXISTS "sendBillingsToFBR" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "accessHours" integer
    `);

    await queryRunner.query(
      `DROP INDEX IF EXISTS "uq_business_subscriptions_businessId"`,
    );
    for (const table of ["business_subscriptions", "client_clientSubscriptions"]) {
      await queryRunner.query(`
        ALTER TABLE "${table}"
        ADD COLUMN IF NOT EXISTS "isActive" boolean NOT NULL DEFAULT true
      `);
      await queryRunner.query(`
        UPDATE "${table}" SET "isActive" = ("status" = 'ACTIVE')
      `);
      await queryRunner.query(`
        ALTER TABLE "${table}"
          DROP COLUMN IF EXISTS "accessUntil",
          DROP COLUMN IF EXISTS "trialEndsAt",
          DROP COLUMN IF EXISTS "status"
      `);
    }

    await queryRunner.query(`
      ALTER TABLE "subscriptions"
        ADD COLUMN IF NOT EXISTS "signupFee" numeric(20,2),
        ADD COLUMN IF NOT EXISTS "sendBillingsToFBR" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      UPDATE "subscriptions" SET "sendBillingsToFBR" = true
      WHERE 'FBR' = ANY("integrationTypes"::text[])
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "integrationTypes"
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."subscriptions_integrationtypes_enum"`,
    );
  }
}

/**
 * `subscriptions.settings` — free-form plan settings, as client subscription
 * plans already have. Its first key is `integrationTypes`: the tax authorities
 * the plan's invoices are filed with.
 *
 * Nullable and additive: existing plans are left as they are, and a plan with
 * no settings files nowhere.
 */
export class SubscriptionSettings1788100000000 implements MigrationInterface {
  name = "SubscriptionSettings1788100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "settings" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "settings"
    `);
  }
}

export class SubscriptionsAndSettings1788100000000 implements MigrationInterface {
  name = "SubscriptionsAndSettings1788100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new Subscriptions1787400000000().up(queryRunner);
    await new SubscriptionSettings1788100000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new SubscriptionSettings1788100000000().down(queryRunner);
    await new Subscriptions1787400000000().down(queryRunner);
  }
}
