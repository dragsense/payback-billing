import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `companies` — the link table that makes one owner able to hold many
 * companies.
 *
 * `company_information` keeps only the fields; who a company belongs to moves
 * here (`userId`, `businessId`, `clientId`, `integrationId`) with a one-to-one
 * `companyInformationId`. Three shapes are legal, enforced by the two CHECKs:
 * a business's own company, its profile for one integration, or a client's
 * company.
 *
 * Backfill derives the scope from `company_information.userId`, which still
 * exists at this point — migration `1787000000000` drops it afterwards. A row
 * whose user is neither a business owner nor a client of that tenant cannot be
 * scoped and makes the CHECK validation fail; the release notes carry the
 * pre-flight query that lists them.
 */
export class CompaniesTable1786700000000 implements MigrationInterface {
  name = "CompaniesTable1786700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "companies" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "userId" uuid NOT NULL,
        "businessId" uuid,
        "clientId" uuid,
        "integrationId" uuid,
        "companyInformationId" uuid NOT NULL,
        CONSTRAINT "PK_companies" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "FK_companies_userId"
          FOREIGN KEY ("userId") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "FK_companies_businessId"
          FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "FK_companies_clientId"
          FOREIGN KEY ("clientId") REFERENCES "clients"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "FK_companies_integrationId"
          FOREIGN KEY ("integrationId") REFERENCES "business_integrations"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "FK_companies_companyInformationId"
          FOREIGN KEY ("companyInformationId")
          REFERENCES "company_information"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_companies_companyInformationId"
        ON "companies" ("companyInformationId")
    `);
    // One seller profile per integration.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_companies_business_integration"
        ON "companies" ("businessId", "integrationId")
        WHERE "integrationId" IS NOT NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_businessId"
        ON "companies" ("businessId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_clientId"
        ON "companies" ("clientId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_integrationId"
        ON "companies" ("integrationId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_companies_tenantId"
        ON "companies" ("tenantId")
    `);

    // NOT VALID first — the backfill below has to run before they can hold.
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "CHK_companies_one_scope"
          CHECK (("businessId" IS NULL) <> ("clientId" IS NULL)) NOT VALID;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "companies"
          ADD CONSTRAINT "CHK_companies_integration_is_business"
          CHECK ("integrationId" IS NULL OR "businessId" IS NOT NULL) NOT VALID;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Seller side: the company's user owns a business. An owner currently has
    // at most one company row, so the oldest-business tie-break is only
    // reached in already-degenerate data.
    await queryRunner.query(`
      INSERT INTO "companies"
        ("tenantId", "userId", "businessId", "companyInformationId")
      SELECT ci."tenantId", ci."userId", b."id", ci."id"
      FROM "company_information" ci
      JOIN (
        SELECT DISTINCT ON ("userId") "id", "userId"
        FROM "businesses"
        WHERE "deletedAt" IS NULL
        ORDER BY "userId", "createdAt" ASC, "id" ASC
      ) b ON b."userId" = ci."userId"
      WHERE ci."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "companies" c
          WHERE c."companyInformationId" = ci."id"
        )
    `);

    // Buyer side: the company's user is a client in the same tenant.
    await queryRunner.query(`
      INSERT INTO "companies"
        ("tenantId", "userId", "clientId", "companyInformationId")
      SELECT ci."tenantId", ci."userId", cl."id", ci."id"
      FROM "company_information" ci
      JOIN "clients" cl
        ON cl."userId" = ci."userId"
       AND cl."deletedAt" IS NULL
       AND cl."tenantId" IS NOT DISTINCT FROM ci."tenantId"
      WHERE ci."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "companies" c
          WHERE c."companyInformationId" = ci."id"
        )
    `);

    await queryRunner.query(`
      ALTER TABLE "companies" VALIDATE CONSTRAINT "CHK_companies_one_scope"
    `);
    await queryRunner.query(`
      ALTER TABLE "companies"
      VALIDATE CONSTRAINT "CHK_companies_integration_is_business"
    `);
  }

  /** Lossless — every column here is derived from `company_information`. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "companies"`);
  }
}
