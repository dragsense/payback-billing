import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The filing catalogues — HS codes, item serial numbers, tax rates, SROs, units
 * of measure and sale types.
 *
 * Payback hardcoded these as TypeScript constants, so there is nothing to carry
 * across; they are seeded on boot (`SEED_ENABLED`) and then editable per tenant.
 * `isSystem` marks a seeded row, so a tenant's own additions survive a reseed.
 *
 * `sale_types` carries three extra columns because a sale type also decides the
 * FBR scenario id a submission is filed under, and that differs by whether the
 * buyer is registered.
 *
 * `countries` and `provinces` are new: Payback kept country as free text and
 * provinces as a hardcoded list, so a province could not be tied to a country.
 * `provinces.countryId` is what lets the province picker follow the country
 * chosen above it. The seeded province spellings are copied verbatim from
 * Payback — the tax authority matches them literally.
 */
export class Lookups1787600000000 implements MigrationInterface {
  name = "Lookups1787600000000";

  private readonly base = `
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "tenantId" uuid,
      "createdByUserId" uuid,
      "updatedByUserId" uuid,
      "deletedByUserId" uuid,
      "deletedAt" TIMESTAMP WITH TIME ZONE,
      "value" character varying(255) NOT NULL,
      "isSystem" boolean NOT NULL DEFAULT false`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ["hs_codes", "item_nos", "rates", "sros", "uoms"]) {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${table}" (${this.base},
          CONSTRAINT "PK_${table}" PRIMARY KEY ("id")
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_tenantId" ON "${table}" ("tenantId")
      `);
      // One entry per value per tenant; a seeded row and a tenant's own edit of
      // the same value would otherwise both show in the picker.
      await queryRunner.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "uq_${table}_tenant_value"
          ON "${table}" ("tenantId", "value") WHERE "deletedAt" IS NULL
      `);
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sale_types" (${this.base},
        "registeredSerialNo" character varying(50),
        "unregisteredSerialNo" character varying(50),
        "rule" character varying(20),
        CONSTRAINT "PK_sale_types" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_sale_types_tenantId"
        ON "sale_types" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_sale_types_tenant_value"
        ON "sale_types" ("tenantId", "value") WHERE "deletedAt" IS NULL
    `);

    // Countries behave like any other catalogue.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "countries" (${this.base},
        CONSTRAINT "PK_countries" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_countries_tenantId" ON "countries" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_countries_tenant_value"
        ON "countries" ("tenantId", "value") WHERE "deletedAt" IS NULL
    `);

    // Provinces belong to a country, so they are unique per country rather than
    // globally — two countries may legitimately share a province name.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "provinces" (${this.base},
        "countryId" uuid,
        CONSTRAINT "PK_provinces" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "provinces"
          ADD CONSTRAINT "FK_provinces_countryId"
          FOREIGN KEY ("countryId") REFERENCES "countries"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_provinces_tenantId" ON "provinces" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_provinces_countryId" ON "provinces" ("countryId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_provinces_country_value"
        ON "provinces" ("countryId", "value") WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      "provinces",
      "countries",
      "sale_types",
      "uoms",
      "sros",
      "rates",
      "item_nos",
      "hs_codes",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
  }
}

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

/**
 * `businesses.subdomain` becomes `businesses.domain`, because it now holds two
 * kinds of value.
 *
 * Payback served every business at `<label>.<platform domain>`, so a single
 * label was all it stored. A business may now instead point a domain it owns at
 * the app, so the column holds **either**:
 *
 *  - a bare label — `acme` — served at `acme.<platform domain>`
 *  - a whole domain — `acme.com`, `shop.acme.com` — served as itself
 *
 * A **rename**, not a drop and add: every existing value is a valid label and
 * stays exactly as it was. The column widens to 253 characters, the maximum
 * length of a DNS name, since a full domain no longer fits a single label.
 *
 * `subscriptions.supportsCustomDomain` is what entitles a business to the second
 * form. Existing plans default to `false`, so nobody silently gains the feature.
 */
export class BusinessDomain1787800000000 implements MigrationInterface {
  name = "BusinessDomain1787800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'subdomain')
           AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'domain') THEN
          ALTER TABLE "businesses" RENAME COLUMN "subdomain" TO "domain";
        END IF;
      END $$;
    `);

    // A full domain does not fit a single label's 63 characters.
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ALTER COLUMN "domain" TYPE character varying(253)
    `);

    // Postgres keeps the old index name through a column rename.
    await queryRunner.query(`
      ALTER INDEX IF EXISTS "idx_business_subdomain" RENAME TO "idx_business_domain"
    `);
    // The initial also put a plain UNIQUE constraint on the column, which the
    // rename carried over under its original name. The named index is enough.
    await queryRunner.query(`
      ALTER TABLE "businesses"
      DROP CONSTRAINT IF EXISTS "UQ_88ff87b03c7ac3c03b50cdff6d8"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_business_domain"
        ON "businesses" ("domain")
    `);
    // The platform's own business — set by the seed, never by a form.
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "isPlatform" boolean NOT NULL DEFAULT false
    `);
    // At most one — like the platform owner.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_businesses_is_platform"
        ON "businesses" ("isPlatform") WHERE "isPlatform" = true
    `);

    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "supportsCustomDomain" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "supportsCustomDomain"
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_businesses_is_platform"`);
    await queryRunner.query(`
      ALTER TABLE "businesses" DROP COLUMN IF EXISTS "isPlatform"
    `);

    // Anything longer than a label cannot go back into the old column, and
    // anything with a dot was never a subdomain. Clear those rather than fail —
    // they are businesses on their own domain, which the old schema cannot hold.
    await queryRunner.query(`
      UPDATE "businesses" SET "domain" = NULL
      WHERE "domain" LIKE '%.%' OR length("domain") > 63
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ALTER COLUMN "domain" TYPE character varying(255)
    `);
    await queryRunner.query(`
      ALTER INDEX IF EXISTS "idx_business_domain" RENAME TO "idx_business_subdomain"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "businesses"
          ADD CONSTRAINT "UQ_88ff87b03c7ac3c03b50cdff6d8" UNIQUE ("domain");
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'domain') THEN
          ALTER TABLE "businesses" RENAME COLUMN "domain" TO "subdomain";
        END IF;
      END $$;
    `);
  }
}

/**
 * `permissions.isAllowedForBusiness` — the platform owner's decision, per
 * catalog permission, on whether businesses may be given it.
 *
 * Defaults to `true`, so every existing permission stays allowed and roles
 * and pickers behave exactly as before until one is switched off.
 */
export class BusinessPermissions1787900000000 implements MigrationInterface {
  name = "BusinessPermissions1787900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "permissions"
      ADD COLUMN IF NOT EXISTS "isAllowedForBusiness" boolean NOT NULL DEFAULT true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "permissions" DROP COLUMN IF EXISTS "isAllowedForBusiness"
    `);
  }
}

/**
 * Business admins lose the tenant id on their email.
 *
 * Payback held email unique globally, so a business's ADMIN user — who shares
 * an address with the business owner — was stored as
 * `admin@email.com_<tenantId>`. Email is unique per tenant here (see the
 * `platform` migration), so the suffix is only noise: it shows in the UI and is
 * not what the person types to sign in.
 *
 * Only ADMIN-level rows (`level = 2`) whose email ends in `_` + their own
 * tenant id are touched. A row is left alone when another live user in the same
 * tenant already has the bare address, since stripping it would break
 * `UQ_users_email_tenant`.
 */
export class AdminEmailTenantSuffix1788200000000 implements MigrationInterface {
  name = "AdminEmailTenantSuffix1788200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // `_` + a uuid is 37 characters.
    await queryRunner.query(`
      UPDATE "users" u
      SET "email" = left(u."email", length(u."email") - 37)
      WHERE u."level" = 2
        AND u."tenantId" IS NOT NULL
        AND right(u."email", 37) = '_' || u."tenantId"::text
        AND NOT EXISTS (
          SELECT 1 FROM "users" other
          WHERE other."id" <> u."id"
            AND other."tenantId" = u."tenantId"
            AND other."deletedAt" IS NULL
            AND other."email" = left(u."email", length(u."email") - 37)
        )
    `);
  }

  /**
   * Not reversible: once stripped, an admin who had the suffix cannot be told
   * from one created here without it. Nothing depends on the suffix, so there
   * is nothing to restore.
   */
  public async down(): Promise<void> {}
}

/**
 * Per-person portal rights.
 *
 * - `staff.portalAccess` / `clients.portalAccess` — whether that staff member or
 *   client may use the business portal at all. Defaults to **on**, so everyone
 *   who can sign in today still can.
 * - `clients.canCancelSubscription` — whether the client may cancel their own
 *   subscription from the portal. Defaults to **off**: until a business turns
 *   it on for a client, only the business cancels.
 *
 * Additive: no existing row changes meaning.
 */
export class PortalAccess1788300000000 implements MigrationInterface {
  name = "PortalAccess1788300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "staff"
      ADD COLUMN IF NOT EXISTS "portalAccess" boolean NOT NULL DEFAULT true
    `);
    await queryRunner.query(`
      ALTER TABLE "clients"
      ADD COLUMN IF NOT EXISTS "portalAccess" boolean NOT NULL DEFAULT true
    `);
    await queryRunner.query(`
      ALTER TABLE "clients"
      ADD COLUMN IF NOT EXISTS "canCancelSubscription" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "canCancelSubscription"
    `);
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "portalAccess"
    `);
    await queryRunner.query(`
      ALTER TABLE "staff" DROP COLUMN IF EXISTS "portalAccess"
    `);
  }
}

export class PlatformAccess1788300000000 implements MigrationInterface {
  name = "PlatformAccess1788300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new Lookups1787600000000().up(queryRunner);
    await new Platform1787700000000().up(queryRunner);
    await new BusinessDomain1787800000000().up(queryRunner);
    await new BusinessPermissions1787900000000().up(queryRunner);
    await new AdminEmailTenantSuffix1788200000000().up(queryRunner);
    await new PortalAccess1788300000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new PortalAccess1788300000000().down(queryRunner);
    await new AdminEmailTenantSuffix1788200000000().down();
    await new BusinessPermissions1787900000000().down(queryRunner);
    await new BusinessDomain1787800000000().down(queryRunner);
    await new Platform1787700000000().down(queryRunner);
    await new Lookups1787600000000().down(queryRunner);
  }
}
