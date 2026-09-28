import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Platform-wide changes that belong to no single feature.
 *
 * The important one is **email uniqueness**. Payback held email unique globally
 * (`UQ_97672ac88f789774dd47f7c8be3`), which cannot work here: a business owner
 * and its paired ADMIN row share one email, and one person may be a client of
 * several businesses. It becomes unique *per tenant*, with a separate index for
 * the tenant-less rows (platform owner, business owners).
 *
 * Also: API keys for machine access, FCM device tokens beside the existing web
 * push subscriptions, and the removal of the payment/AI processor columns and the
 * staff emergency-contact fields, none of which this product uses.
 *
 * The notification and ticket enum columns become plain `varchar`, so adding a
 * type no longer needs a migration.
 */
export class Platform1787700000000 implements MigrationInterface {
  name = "Platform1787700000000";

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

    // ── Email unique per tenant ───────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP CONSTRAINT IF EXISTS "UQ_97672ac88f789774dd47f7c8be3"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_tenant"
        ON "users" ("email", "tenantId")
        WHERE "tenantId" IS NOT NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_no_tenant"
        ON "users" ("email")
        WHERE "tenantId" IS NULL AND "deletedAt" IS NULL
    `);

    // ── API keys ──────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "auth_api_keys" (${base},
        "userId" uuid NOT NULL,
        "name" character varying(80) NOT NULL,
        "keyPrefix" character varying(32) NOT NULL,
        "keyHash" character varying(128) NOT NULL,
        "scopes" text,
        "expiresAt" TIMESTAMP WITH TIME ZONE,
        "lastUsedAt" TIMESTAMP WITH TIME ZONE,
        "revokedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_auth_api_keys" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "auth_api_keys"
          ADD CONSTRAINT "FK_auth_api_keys_userId"
          FOREIGN KEY ("userId") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_auth_api_keys_tenantId" ON "auth_api_keys" ("tenantId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_auth_api_keys_userId" ON "auth_api_keys" ("userId")`,
    );
    // Lookup is by prefix, verification by hash — hence one index each.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_auth_api_keys_keyPrefix" ON "auth_api_keys" ("keyPrefix")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_api_keys_keyHash" ON "auth_api_keys" ("keyHash")`,
    );

    // ── FCM device tokens ─────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "fcm_device_tokens" (${base},
        "userId" character varying NOT NULL,
        "token" text NOT NULL,
        "platform" character varying(20) NOT NULL,
        "deviceId" character varying(255),
        CONSTRAINT "UQ_fcm_device_tokens_user_token" UNIQUE ("userId", "token"),
        CONSTRAINT "PK_fcm_device_tokens" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_fcm_device_tokens_tenantId" ON "fcm_device_tokens" ("tenantId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_fcm_device_tokens_userId" ON "fcm_device_tokens" ("userId")`,
    );

    // ── Notifications: enums become varchar ───────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "notifications"
        ALTER COLUMN "type" TYPE character varying(32) USING "type"::text,
        ALTER COLUMN "type" SET DEFAULT 'info',
        ALTER COLUMN "priority" TYPE character varying(32) USING "priority"::text,
        ALTER COLUMN "priority" SET DEFAULT 'normal'
    `);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."notifications_type_enum"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."notifications_priority_enum"`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_notifications_entityId" ON "notifications" ("entityId")`,
    );

    // ── Push subscriptions keyed by a string user id ───────────────────────
    // Matches `fcm_device_tokens`, so both channels take the same identifier.
    await queryRunner.query(`
      ALTER TABLE "push_subscriptions"
      DROP CONSTRAINT IF EXISTS "FK_4cc061875e9eecc311a94b3e431"
    `);
    await queryRunner.query(`
      ALTER TABLE "push_subscriptions"
      ALTER COLUMN "userId" TYPE character varying USING "userId"::text
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "push_subscriptions"
          ADD CONSTRAINT "UQ_push_subscriptions_user_endpoint"
          UNIQUE ("userId", "endpoint");
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_push_subscriptions_userId" ON "push_subscriptions" ("userId")`,
    );

    // ── One profile per user ──────────────────────────────────────────────
    await queryRunner.query(`DELETE FROM "profiles" WHERE "userId" IS NULL`);
    await queryRunner.query(`
      DELETE FROM "profiles" a USING "profiles" b
      WHERE a."userId" = b."userId" AND a."createdAt" > b."createdAt"
    `);
    await queryRunner.query(`
      ALTER TABLE "profiles" ALTER COLUMN "userId" SET NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_profiles_userId"
        ON "profiles" ("userId") WHERE "deletedAt" IS NULL
    `);
    // Staff HR fields this product does not collect.
    await queryRunner.query(`
      ALTER TABLE "profiles"
        DROP COLUMN IF EXISTS "emergencyContactName",
        DROP COLUMN IF EXISTS "emergencyContactNumber",
        DROP COLUMN IF EXISTS "alternativeEmergencyContactNumber",
        DROP COLUMN IF EXISTS "emergencyContactRelationship",
        DROP COLUMN IF EXISTS "rfid"
    `);

    // ── Tickets: reordered enums ──────────────────────────────────────────
    // Recreated rather than altered, because the member order changed.
    const ticketEnums: [string, string, string][] = [
      ["status", "'open', 'in_progress', 'pending', 'resolved', 'closed'", "open"],
      ["priority", "'low', 'medium', 'high', 'urgent'", "medium"],
      [
        "category",
        "'general', 'technical', 'billing', 'account', 'feature_request', 'bug_report'",
        "general",
      ],
    ];
    for (const [column, members, fallback] of ticketEnums) {
      const type = `tickets_${column}_enum`;
      await queryRunner.query(
        `ALTER TYPE "public"."${type}" RENAME TO "${type}_old"`,
      );
      await queryRunner.query(
        `CREATE TYPE "public"."${type}" AS ENUM(${members})`,
      );
      await queryRunner.query(
        `ALTER TABLE "tickets" ALTER COLUMN "${column}" DROP DEFAULT`,
      );
      await queryRunner.query(`
        ALTER TABLE "tickets" ALTER COLUMN "${column}"
          TYPE "public"."${type}" USING "${column}"::"text"::"public"."${type}"
      `);
      await queryRunner.query(
        `ALTER TABLE "tickets" ALTER COLUMN "${column}" SET DEFAULT '${fallback}'`,
      );
      await queryRunner.query(`DROP TYPE IF EXISTS "public"."${type}_old"`);
    }

    // ── Processors this product never used ────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "businesses"
        DROP COLUMN IF EXISTS "paymentProcessorId",
        DROP COLUMN IF EXISTS "aiProcessorId"
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_processors"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_processors"`);
  }

  /**
   * Lossy: the dropped processor tables, their business columns and the profile
   * HR fields come back empty, and a globally-unique email cannot be restored
   * where two tenants now share one.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses"
        ADD COLUMN IF NOT EXISTS "paymentProcessorId" uuid,
        ADD COLUMN IF NOT EXISTS "aiProcessorId" uuid
    `);

    await queryRunner.query(`
      ALTER TABLE "profiles"
        ADD COLUMN IF NOT EXISTS "emergencyContactName" character varying(255),
        ADD COLUMN IF NOT EXISTS "emergencyContactNumber" character varying(20),
        ADD COLUMN IF NOT EXISTS "alternativeEmergencyContactNumber" character varying(20),
        ADD COLUMN IF NOT EXISTS "emergencyContactRelationship" character varying(100),
        ADD COLUMN IF NOT EXISTS "rfid" character varying(100)
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_profiles_userId"`);
    await queryRunner.query(`
      ALTER TABLE "profiles" ALTER COLUMN "userId" DROP NOT NULL
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_push_subscriptions_userId"`);
    await queryRunner.query(`
      ALTER TABLE "push_subscriptions"
      DROP CONSTRAINT IF EXISTS "UQ_push_subscriptions_user_endpoint"
    `);
    await queryRunner.query(`
      ALTER TABLE "push_subscriptions"
      ALTER COLUMN "userId" TYPE uuid USING "userId"::uuid
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_notifications_entityId"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "fcm_device_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_api_keys"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_no_tenant"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_tenant"`);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "users"
          ADD CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email");
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
  }
}
