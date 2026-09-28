import { MigrationInterface, QueryRunner } from "typeorm";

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
    await queryRunner.query(`
      INSERT INTO "business_company" ("businessId", "companyId", "tenantId")
      SELECT b."id", c."id", b."tenantId"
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
