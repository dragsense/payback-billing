import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `business_integrations` carried its own copy of the nine company/tax columns
 * — the same set as `company_information` — because a business may register
 * separately with FBR and PRA and the old one-company-per-user model had no
 * room for that.
 *
 * With `companies` in place those profiles are ordinary company rows scoped to
 * the integration (`businessId` + `integrationId`), so the data moves and the
 * duplicated columns go.
 *
 * `down()` restores the columns and copies the values back, but it cannot know
 * which rows it created here, so it leaves the migrated companies in place —
 * re-running `up()` would then skip them. Dump `business_integrations` first.
 */
export class MigrateBusinessIntegrationCompanies1786800000000
  implements MigrationInterface
{
  name = "MigrateBusinessIntegrationCompanies1786800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // One company_information row per integration that has any company data,
    // tagged with the integration id so the companies insert can find it.
    await queryRunner.query(`
      CREATE TEMP TABLE "bi_company_map" AS
      SELECT bi."id" AS "integrationId",
             bi."businessId" AS "businessId",
             b."userId" AS "userId",
             bi."tenantId" AS "tenantId",
             uuid_generate_v4() AS "companyInformationId",
             bi."ntn", bi."companyName", bi."companyAddress",
             bi."companyPhoneNumber", bi."companyProvince", bi."companyCountry",
             bi."companyLogoId", bi."isRegistered", bi."bankNotes"
      FROM "business_integrations" bi
      JOIN "businesses" b ON b."id" = bi."businessId"
      WHERE bi."deletedAt" IS NULL
        AND b."userId" IS NOT NULL
        AND (
          bi."ntn" IS NOT NULL OR bi."companyName" IS NOT NULL
          OR bi."companyAddress" IS NOT NULL
          OR bi."companyPhoneNumber" IS NOT NULL
          OR bi."companyProvince" IS NOT NULL
          OR bi."companyCountry" IS NOT NULL
          OR bi."companyLogoId" IS NOT NULL
          OR bi."bankNotes" IS NOT NULL
          OR bi."isRegistered" = true
        )
        AND NOT EXISTS (
          SELECT 1 FROM "companies" c WHERE c."integrationId" = bi."id"
        )
    `);

    await queryRunner.query(`
      INSERT INTO "company_information"
        ("id", "tenantId", "userId", "ntn", "companyName", "companyAddress",
         "companyPhoneNumber", "companyProvince", "companyCountry",
         "companyLogoId", "isRegistered", "bankNotes")
      SELECT m."companyInformationId", m."tenantId", m."userId", m."ntn",
             m."companyName", m."companyAddress", m."companyPhoneNumber",
             m."companyProvince", m."companyCountry", m."companyLogoId",
             COALESCE(m."isRegistered", false), m."bankNotes"
      FROM "bi_company_map" m
    `);

    await queryRunner.query(`
      INSERT INTO "companies"
        ("tenantId", "userId", "businessId", "integrationId",
         "companyInformationId")
      SELECT m."tenantId", m."userId", m."businessId", m."integrationId",
             m."companyInformationId"
      FROM "bi_company_map" m
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "bi_company_map"`);

    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      DROP CONSTRAINT IF EXISTS "FK_business_integrations_companyLogoId"
    `);
    for (const column of [
      "ntn",
      "companyName",
      "companyAddress",
      "companyPhoneNumber",
      "companyProvince",
      "companyCountry",
      "companyLogoId",
      "isRegistered",
      "bankNotes",
    ]) {
      await queryRunner.query(`
        ALTER TABLE "business_integrations" DROP COLUMN IF EXISTS "${column}"
      `);
    }
  }

  /**
   * Lossy: the columns come back and the values are copied from each
   * integration's company row, but the rows created by `up()` are not deleted
   * (nothing records which they were).
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
        ADD COLUMN IF NOT EXISTS "ntn" character varying(50),
        ADD COLUMN IF NOT EXISTS "companyName" character varying(255),
        ADD COLUMN IF NOT EXISTS "companyAddress" text,
        ADD COLUMN IF NOT EXISTS "companyPhoneNumber" character varying(20),
        ADD COLUMN IF NOT EXISTS "companyProvince" text,
        ADD COLUMN IF NOT EXISTS "companyCountry" text,
        ADD COLUMN IF NOT EXISTS "companyLogoId" uuid,
        ADD COLUMN IF NOT EXISTS "isRegistered" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "bankNotes" text
    `);

    await queryRunner.query(`
      UPDATE "business_integrations" bi SET
        "ntn" = ci."ntn",
        "companyName" = ci."companyName",
        "companyAddress" = ci."companyAddress",
        "companyPhoneNumber" = ci."companyPhoneNumber",
        "companyProvince" = ci."companyProvince",
        "companyCountry" = ci."companyCountry",
        "companyLogoId" = ci."companyLogoId",
        "isRegistered" = COALESCE(ci."isRegistered", false),
        "bankNotes" = ci."bankNotes"
      FROM "companies" c
      JOIN "company_information" ci ON ci."id" = c."companyInformationId"
      WHERE c."integrationId" = bi."id" AND c."deletedAt" IS NULL
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "business_integrations"
          ADD CONSTRAINT "FK_business_integrations_companyLogoId"
          FOREIGN KEY ("companyLogoId") REFERENCES "uploaded_files"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
  }
}
