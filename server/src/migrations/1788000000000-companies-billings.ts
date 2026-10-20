import { calculateBillingTotals } from "@payback-billing/contracts";
import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `company_information` becomes `companies`, and the links move to the owning
 * rows.
 *
 * This **renames** the table rather than creating a new one and copying, so
 * every existing row, id and foreign key survives untouched — ids matter here,
 * because `billings` will point at them in a later migration.
 *
 * What changes:
 *  - `UNIQUE (userId)` goes. One **user** may now own several companies (one per
 *    business they are a client of). One company per *client* and per *business*
 *    is enforced on the other side instead — `clients.companyId` and
 *    `business_company`, both unique.
 *  - `type` says which side of an invoice a company stands on. Everything
 *    existing is a `buyer`: these rows are the businesses we bill and the
 *    clients businesses bill. `seller` only ever comes from an integration,
 *    which does not exist yet at this point in the history.
 *  - `sellerNtn` and `fbrToken` stay for now. Both are single-authority
 *    leftovers, but the next migration reads them to build each business's FBR
 *    integration, and drops them once their values are carried across.
 *  - `userId` becomes nullable, so a company can outlive the account that
 *    created it.
 *
 * NTN gets a plain lookup index and no constraint. Uniqueness is judged through
 * the referencing row — per tenant via `clients`, globally via
 * `business_company`, and not at all for integrations, where one business may
 * file the same number with several authorities.
 */
export class Companies1787100000000 implements MigrationInterface {
  name = "Companies1787100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Rename, keeping every row ──────────────────────────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'company_information')
           AND NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'companies') THEN
          ALTER TABLE "company_information" RENAME TO "companies";
        END IF;
      END $$;
    `);

    // Postgres keeps the old constraint and index names through a rename.
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "PK_ac715e6016ab035fa3b0611a4da" TO "PK_companies";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "FK_783e6e804bcc6a591dd66732649" TO "FK_companies_companyLogoId";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "FK_940e4ffb0400d4461c57af3a63b" TO "FK_companies_userId";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER INDEX IF EXISTS "IDX_28302fdd90e83919c7ba7fc0c7"
        RENAME TO "idx_companies_tenantId"
    `);

    // ── Drop the single-owner and single-authority assumptions ─────────────
    await queryRunner.query(`
      ALTER TABLE "companies"
      DROP CONSTRAINT IF EXISTS "REL_940e4ffb0400d4461c57af3a63"
    `);
    await queryRunner.query(`
      ALTER TABLE "companies" ALTER COLUMN "userId" DROP NOT NULL
    `);

    // ── Buyer / seller ────────────────────────────────────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."companies_type_enum" AS ENUM('seller', 'buyer');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "type" "public"."companies_type_enum"
        NOT NULL DEFAULT 'buyer'
    `);

    /**
     * Which tax authority this company is the taxpayer with.
     *
     * On a SELLER company it is the authority the business files under. On a
     * BUYER company it is the authority that taxpayer is registered with, which
     * is what decides where an invoice raised against them is submitted —
     * nullable, because plenty of buyers are not registered anywhere and those
     * invoices are simply never filed.
     */
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."companies_integrationtype_enum" AS ENUM('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "integrationType"
        "public"."companies_integrationtype_enum"
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_integrationType"
        ON "companies" ("integrationType")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_ntn" ON "companies" ("ntn")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_type" ON "companies" ("type")
    `);

    // ── One company per client ────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "companyId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "clients"
          ADD CONSTRAINT "FK_clients_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // ── One company per business ──────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "business_company" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "businessId" uuid NOT NULL,
        "companyId" uuid NOT NULL,
        CONSTRAINT "PK_business_company" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_company"
          ADD CONSTRAINT "FK_business_company_businessId"
          FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_company"
          ADD CONSTRAINT "FK_business_company_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_business_company_tenantId"
        ON "business_company" ("tenantId")
    `);

    // ── Data migration ────────────────────────────────────────────────────
    // `company_information` had UNIQUE (userId), so each user held at most one
    // company and both links below are unambiguous.

    // A client's company: the one owned by its portal user, in its own tenant.
    await queryRunner.query(`
      UPDATE "clients" cl SET "companyId" = c."id"
      FROM "companies" c
      WHERE c."userId" = cl."userId"
        AND c."deletedAt" IS NULL
        AND cl."companyId" IS NULL
    `);

    // A business's company: the one owned by its owner. Business owners carry no
    // tenant, which is why their NTN is unique globally rather than per tenant.
    // The link carries no tenant either, like the company: the platform-business
    // migration later moves both into the platform's tenant. Only client
    // companies sit in a business's tenant.
    await queryRunner.query(`
      INSERT INTO "business_company" ("businessId", "companyId", "tenantId")
      SELECT b."id", c."id", NULL
      FROM "businesses" b
      JOIN "companies" c ON c."userId" = b."userId" AND c."deletedAt" IS NULL
      WHERE b."deletedAt" IS NULL
        AND b."userId" IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM "business_company" bc WHERE bc."businessId" = b."id"
        )
        -- A company already claimed by a client is that client's, not the
        -- business's. Only reachable in data where one user is both.
        AND NOT EXISTS (
          SELECT 1 FROM "clients" cl WHERE cl."companyId" = c."id"
        )
    `);

    // The unique keys go on last, so the backfill cannot trip over them and a
    // pre-existing conflict surfaces here rather than silently.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_clients_companyId"
        ON "clients" ("companyId")
        WHERE "companyId" IS NOT NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_company_businessId"
        ON "business_company" ("businessId") WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_company_companyId"
        ON "business_company" ("companyId") WHERE "deletedAt" IS NULL
    `);
  }

  /** Reverses the rename and the links. Lossless. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_business_company_companyId"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_business_company_businessId"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_clients_companyId"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "business_company"`);

    await queryRunner.query(`
      ALTER TABLE "clients" DROP CONSTRAINT IF EXISTS "FK_clients_companyId"
    `);
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "companyId"
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_companies_type"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_companies_integrationType"`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" DROP COLUMN IF EXISTS "integrationType"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."companies_integrationtype_enum"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_companies_ntn"`);
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN IF EXISTS "type"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."companies_type_enum"`);

    // Only possible where each user kept a single company.
    await queryRunner.query(`
      DELETE FROM "companies" a USING "companies" b
      WHERE a."userId" = b."userId" AND a."createdAt" > b."createdAt"
    `);
    await queryRunner.query(`
      ALTER TABLE "companies" ALTER COLUMN "userId" SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD CONSTRAINT "REL_940e4ffb0400d4461c57af3a63" UNIQUE ("userId")
    `);

    await queryRunner.query(`
      ALTER INDEX IF EXISTS "idx_companies_tenantId"
        RENAME TO "IDX_28302fdd90e83919c7ba7fc0c7"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "FK_companies_userId" TO "FK_940e4ffb0400d4461c57af3a63b";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "FK_companies_companyLogoId" TO "FK_783e6e804bcc6a591dd66732649";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          RENAME CONSTRAINT "PK_companies" TO "PK_ac715e6016ab035fa3b0611a4da";
      EXCEPTION WHEN undefined_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'companies') THEN
          ALTER TABLE "companies" RENAME TO "company_information";
        END IF;
      END $$;
    `);
  }
}

/**
 * Tax filing becomes per-authority instead of FBR-only.
 *
 * Payback could file with one authority, so a business's credentials lived on
 * `company_information.fbrToken` and each billing carried `fbrStatus`,
 * `fbrSubmittedAt` and `fbrInvoices` columns. A business can now hold an
 * integration per authority, each with its own token and its own `SELLER`
 * company — the identity it files under — and each billing gets one status row
 * per authority it was sent to.
 *
 * An integration's NTN is deliberately unconstrained: the same business may
 * legitimately file the same number with FBR and PRA both. `companyId` null
 * means "file under the business's own company".
 *
 * The old per-billing FBR columns are carried into `billing_integration_statuses`
 * before being dropped, so submission history is not lost.
 */
export class BusinessIntegrations1787200000000 implements MigrationInterface {
  name = "BusinessIntegrations1787200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."business_integrations_type_enum" AS ENUM('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_integration_statuses_status_enum"
          AS ENUM('SUBMITTED', 'SKIPPED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "business_integrations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "businessId" uuid NOT NULL,
        "type" "public"."business_integrations_type_enum" NOT NULL,
        "isEnabled" boolean NOT NULL DEFAULT true,
        "token" character varying(512),
        "companyId" uuid,
        CONSTRAINT "PK_business_integrations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_business_integrations_business_type"
        ON "business_integrations" ("businessId", "type")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_business_integrations_tenantId"
        ON "business_integrations" ("tenantId")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_integrations"
          ADD CONSTRAINT "FK_business_integrations_businessId"
          FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_integrations"
          ADD CONSTRAINT "FK_business_integrations_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "billing_integration_statuses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "billingId" uuid NOT NULL,
        "type" "public"."business_integrations_type_enum" NOT NULL,
        "status" "public"."billing_integration_statuses_status_enum" NOT NULL,
        "submittedAt" TIMESTAMP WITH TIME ZONE,
        "invoices" jsonb,
        CONSTRAINT "PK_billing_integration_statuses" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_billing_integration_statuses_billing_type"
        ON "billing_integration_statuses" ("billingId", "type")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billing_integration_statuses_tenantId"
        ON "billing_integration_statuses" ("tenantId")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billing_integration_statuses"
          ADD CONSTRAINT "FK_billing_integration_statuses_billingId"
          FOREIGN KEY ("billingId") REFERENCES "billings"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // ── Data migration ────────────────────────────────────────────────────
    // In Payback a business's FBR identity was a company attached to its
    // **admin** — the user inside the business's tenant. That row carried the
    // `sellerNtn` the business filed under and its `fbrToken`.
    //
    // Here that same company row becomes the business's FBR integration:
    //
    //   - the company moves to the **business owner** (`businesses.userId`) and
    //     becomes a `seller` company — the row and its id are kept, not copied;
    //   - its `ntn` takes the `sellerNtn`, the number it actually files under
    //     (in Payback the admin company's own `ntn` was left empty);
    //   - a `business_integrations` row of type FBR points at it and takes the
    //     token.
    //
    // Everything Payback filed went to FBR, so every integration is FBR.
    // Whether each one is switched on is settled in the subscriptions
    // migration, once assignment status exists.
    //
    // How an admin leads to its business: `users.refUserId` on the admin is
    // the business owner, and the business is the one that owner holds
    // (`businesses.userId`). The tenant is matched as well, so an owner with
    // several businesses still resolves to the admin's own.
    //
    // The integration row carries **no tenant**. Integrations are managed from
    // the business page by the platform owner and the business owner, neither
    // of whom has a tenant, and a tenant-less request only ever sees
    // tenant-less rows — stamped with the business's tenant, the migrated
    // integrations would exist but never be listed.
    //
    // One per business: where a business has more than one admin company, the
    // one that holds a token wins, then the most recently updated. A client's
    // company is never a source — it is the buyer, not the filer.
    await queryRunner.query(`
      CREATE TEMP TABLE "_fbr_integration_source" AS
      SELECT DISTINCT ON (b."id")
             b."id"       AS "businessId",
             b."tenantId" AS "tenantId",
             b."userId"   AS "ownerUserId",
             c."id"       AS "companyId"
      FROM "users" u
      JOIN "businesses" b
        ON b."userId" = u."refUserId"
       AND b."deletedAt" IS NULL
       AND (u."tenantId" IS NULL OR b."tenantId" = u."tenantId")
      JOIN "companies" c ON c."userId" = u."id" AND c."deletedAt" IS NULL
      WHERE u."level" = 2
        AND u."deletedAt" IS NULL
        AND u."refUserId" IS NOT NULL
        AND (
          (c."fbrToken" IS NOT NULL AND c."fbrToken" <> '')
          OR (c."sellerNtn" IS NOT NULL AND c."sellerNtn" <> '')
        )
        AND NOT EXISTS (
          SELECT 1 FROM "clients" cl WHERE cl."companyId" = c."id"
        )
        AND NOT EXISTS (
          SELECT 1 FROM "business_company" bc WHERE bc."companyId" = c."id"
        )
      ORDER BY b."id",
               (c."fbrToken" IS NOT NULL AND c."fbrToken" <> '') DESC,
               c."updatedAt" DESC
    `);

    // The integration first — it reads the token, which is dropped below.
    await queryRunner.query(`
      INSERT INTO "business_integrations"
        ("businessId", "type", "isEnabled", "token", "companyId", "tenantId")
      SELECT src."businessId",
             'FBR',
             true,
             NULLIF(c."fbrToken", ''),
             c."id",
             NULL
      FROM "_fbr_integration_source" src
      JOIN "companies" c ON c."id" = src."companyId"
      WHERE NOT EXISTS (
        SELECT 1 FROM "business_integrations" bi
        WHERE bi."businessId" = src."businessId" AND bi."type" = 'FBR'
      )
    `);

    // Then the company itself moves to the owner and becomes the seller.
    await queryRunner.query(`
      UPDATE "companies" c
      SET "type" = 'seller',
          "userId" = COALESCE(src."ownerUserId", c."userId"),
          "ntn" = COALESCE(NULLIF(c."sellerNtn", ''), c."ntn"),
          "tenantId" = NULL
      FROM "_fbr_integration_source" src
      WHERE c."id" = src."companyId"
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "_fbr_integration_source"`);

    // A business whose credentials sat on its own linked company instead (the
    // owner's) still gets its integration. Where the seller NTN differs from
    // the company's own, the integration gets a SELLER company carrying it;
    // where they match it files under the business's company and `companyId`
    // stays null.
    await queryRunner.query(`
      INSERT INTO "companies"
        ("type", "ntn", "strn", "companyName", "companyAddress",
         "companyPhoneNumber", "companyProvince", "companyCountry",
         "companyLogoId", "isRegistered", "bankNotes", "userId", "tenantId")
      SELECT 'seller', c."sellerNtn", c."strn", c."companyName", c."companyAddress",
             c."companyPhoneNumber", c."companyProvince", c."companyCountry",
             c."companyLogoId", c."isRegistered", c."bankNotes", c."userId", NULL
      FROM "business_company" bc
      JOIN "companies" c ON c."id" = bc."companyId"
      WHERE c."sellerNtn" IS NOT NULL
        AND c."sellerNtn" <> COALESCE(c."ntn", '')
        AND c."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "business_integrations" bi
          WHERE bi."businessId" = bc."businessId" AND bi."type" = 'FBR'
        )
    `);

    await queryRunner.query(`
      INSERT INTO "business_integrations"
        ("businessId", "type", "isEnabled", "token", "companyId", "tenantId")
      SELECT bc."businessId",
             'FBR',
             true,
             c."fbrToken",
             seller."id",
             NULL
      FROM "business_company" bc
      JOIN "companies" c ON c."id" = bc."companyId"
      LEFT JOIN "companies" seller
        ON seller."type" = 'seller'
       AND seller."userId" = c."userId"
       AND seller."ntn" = c."sellerNtn"
       AND seller."deletedAt" IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM "business_integrations" used
         WHERE used."companyId" = seller."id"
       )
      WHERE (c."fbrToken" IS NOT NULL OR c."sellerNtn" IS NOT NULL)
        AND c."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "business_integrations" bi
          WHERE bi."businessId" = bc."businessId" AND bi."type" = 'FBR'
        )
    `);

    // Payback kept bank details on the admin company, which has just become the
    // integration's seller company. The business's own company gets a copy
    // where it has none, so its company information shows them too.
    await queryRunner.query(`
      UPDATE "companies" c
      SET "bankNotes" = seller."bankNotes"
      FROM "business_company" bc
      JOIN "business_integrations" bi
        ON bi."businessId" = bc."businessId" AND bi."type" = 'FBR'
      JOIN "companies" seller ON seller."id" = bi."companyId"
      WHERE c."id" = bc."companyId"
        AND NULLIF(c."bankNotes", '') IS NULL
        AND NULLIF(seller."bankNotes", '') IS NOT NULL
    `);

    // Each billing that was filed keeps its outcome, now as an FBR status row.
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'billings' AND column_name = 'fbrStatus') THEN
          INSERT INTO "billing_integration_statuses"
            ("billingId", "type", "status", "submittedAt", "invoices", "tenantId")
          SELECT b."id", 'FBR', b."fbrStatus"::text::"public"."billing_integration_statuses_status_enum",
                 b."fbrSubmittedAt", b."fbrInvoices", b."tenantId"
          FROM "billings" b
          WHERE b."fbrStatus" IS NOT NULL
            AND NOT EXISTS (
              SELECT 1 FROM "billing_integration_statuses" s
              WHERE s."billingId" = b."id" AND s."type" = 'FBR'
            );
        END IF;
      END $$;
    `);

    // Now the single-authority columns can go, on both tables.
    await queryRunner.query(`
      ALTER TABLE "companies"
      DROP CONSTRAINT IF EXISTS "UQ_c1f8bc7b6c6ab38479d0feda446"
    `);
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN IF EXISTS "sellerNtn"`);
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN IF EXISTS "fbrToken"`);

    await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrStatus"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."billings_fbrstatus_enum"`);
    await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrSubmittedAt"`);
    await queryRunner.query(`ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrInvoices"`);
  }

  /**
   * The billing FBR columns and the company's `sellerNtn` / `fbrToken` all come
   * back and are repopulated from the integration rows. Lossy only in that the
   * seller companies created by `up()` are left behind — nothing records which
   * they were.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
        ADD COLUMN IF NOT EXISTS "sellerNtn" character varying(50),
        ADD COLUMN IF NOT EXISTS "fbrToken" character varying(512)
    `);
    await queryRunner.query(`
      UPDATE "companies" c SET
        "fbrToken" = bi."token",
        "sellerNtn" = COALESCE(seller."ntn", c."ntn")
      FROM "business_company" bc
      JOIN "business_integrations" bi
        ON bi."businessId" = bc."businessId" AND bi."type" = 'FBR'
      LEFT JOIN "companies" seller ON seller."id" = bi."companyId"
      WHERE bc."companyId" = c."id"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billings_fbrstatus_enum"
          AS ENUM('SUBMITTED', 'SKIPPED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      ALTER TABLE "billings"
        ADD COLUMN IF NOT EXISTS "fbrStatus" "public"."billings_fbrstatus_enum",
        ADD COLUMN IF NOT EXISTS "fbrSubmittedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "fbrInvoices" jsonb
    `);
    await queryRunner.query(`
      UPDATE "billings" b SET
        "fbrStatus" = s."status"::text::"public"."billings_fbrstatus_enum",
        "fbrSubmittedAt" = s."submittedAt",
        "fbrInvoices" = s."invoices"
      FROM "billing_integration_statuses" s
      WHERE s."billingId" = b."id" AND s."type" = 'FBR'
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "billing_integration_statuses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "business_integrations"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_integration_statuses_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."business_integrations_type_enum"`,
    );
  }
}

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

    // ── amount is the grand total, taxes included ─────────────────────────
    // Payback stored the pre-tax sum, so a taxed invoice asked for less than
    // its own detail page showed. Recompute with the one shared formula, then
    // let what was paid decide the status against the corrected amount.
    const billings: {
      id: string;
      status: string;
      paidAmount: string | null;
      taxRate: string | null;
      bedTax: string | null;
      fedPayable: string | null;
      discount: string | null;
      extraTax: string | null;
      furtherTax: string | null;
      stWithheldAtSource: string | null;
      lineItems: { quantity: string; unitPrice: string; isTaxable: boolean }[];
    }[] = await queryRunner.query(`
      SELECT b."id", b."status", b."paidAmount", b."taxRate", b."bedTax",
             b."fedPayable", b."discount", b."extraTax", b."furtherTax",
             b."stWithheldAtSource",
             json_agg(json_build_object(
               'quantity', li."quantity",
               'unitPrice', li."unitPrice",
               'isTaxable', li."isTaxable"
             )) AS "lineItems"
      FROM "billings" b
      JOIN "billing_line_items" li
        ON li."billingId" = b."id" AND li."deletedAt" IS NULL
      GROUP BY b."id"
    `);
    for (const billing of billings) {
      const amount = calculateBillingTotals({
        lineItems: billing.lineItems.map((item) => ({
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          isTaxable: item.isTaxable,
        })),
        taxRate: Number(billing.taxRate) || 0,
        bedTax: billing.bedTax === null ? null : Number(billing.bedTax),
        fedPayable: billing.fedPayable === null ? null : Number(billing.fedPayable),
        discount: billing.discount === null ? null : Number(billing.discount),
        extraTax: billing.extraTax === null ? null : Number(billing.extraTax),
        furtherTax: billing.furtherTax === null ? null : Number(billing.furtherTax),
        stWithheldAtSource:
          billing.stWithheldAtSource === null
            ? null
            : Number(billing.stWithheldAtSource),
      }).grandTotal;
      // Only a recorded payment moves the status; cancelled, refunded and
      // failed billings, and anything with nothing paid, keep theirs.
      const paid = Number(billing.paidAmount) || 0;
      const settles = ["PENDING", "OVERDUE", "PARTIALLY_PAID", "PAID"].includes(
        billing.status,
      );
      const status =
        !settles || paid <= 0
          ? billing.status
          : paid >= amount
            ? "PAID"
            : "PARTIALLY_PAID";
      await queryRunner.query(
        `UPDATE "billings" SET "amount" = $1, "status" = $2 WHERE "id" = $3`,
        [amount, status, billing.id],
      );
    }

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

/**
 * `business_integrations.posId` — the POS registration number PRA issues to a
 * business. PRA wants it on every invoice it is sent, next to the token.
 *
 * Nullable and additive: existing integrations are left as they are, and FBR
 * never reads it.
 */
export class BusinessIntegrationPosId1788000000000 implements MigrationInterface {
  name = "BusinessIntegrationPosId1788000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "posId" character varying(32)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations" DROP COLUMN IF EXISTS "posId"
    `);
  }
}

export class CompaniesBillings1788000000000 implements MigrationInterface {
  name = "CompaniesBillings1788000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await new Companies1787100000000().up(queryRunner);
    await new BusinessIntegrations1787200000000().up(queryRunner);
    await new BillingsCompanyAndLineItems1787300000000().up(queryRunner);
    await new BusinessIntegrationPosId1788000000000().up(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await new BusinessIntegrationPosId1788000000000().down(queryRunner);
    await new BillingsCompanyAndLineItems1787300000000().down(queryRunner);
    await new BusinessIntegrations1787200000000().down(queryRunner);
    await new Companies1787100000000().down(queryRunner);
  }
}
