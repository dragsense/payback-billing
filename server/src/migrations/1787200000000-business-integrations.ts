import { MigrationInterface, QueryRunner } from "typeorm";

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
    // Each business that already had FBR credentials or a seller NTN gets an FBR
    // integration. `sellerNtn` was the number it filed under, distinct from the
    // company's own `ntn`, so where the two differ the integration is given its
    // own SELLER company carrying it — which is exactly what the per-integration
    // company is for. Where they match, the integration files under the
    // business's company and `companyId` stays null.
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
    `);

    await queryRunner.query(`
      INSERT INTO "business_integrations"
        ("businessId", "type", "isEnabled", "token", "companyId", "tenantId")
      SELECT bc."businessId",
             'FBR',
             true,
             c."fbrToken",
             seller."id",
             bc."tenantId"
      FROM "business_company" bc
      JOIN "companies" c ON c."id" = bc."companyId"
      LEFT JOIN "companies" seller
        ON seller."type" = 'seller'
       AND seller."userId" = c."userId"
       AND seller."ntn" = c."sellerNtn"
       AND seller."deletedAt" IS NULL
      WHERE (c."fbrToken" IS NOT NULL OR c."sellerNtn" IS NOT NULL)
        AND c."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "business_integrations" bi
          WHERE bi."businessId" = bc."businessId" AND bi."type" = 'FBR'
        )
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
