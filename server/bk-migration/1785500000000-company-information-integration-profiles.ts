import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A client may now hold several company profiles: the default
 * (`integrationType` NULL) plus one per integration its business has enabled.
 *
 * That breaks two of the original constraints:
 *  - `UNIQUE (userId)` — the whole point is several rows per user, replaced by
 *    a pair of partial unique indexes (Postgres treats NULLs as distinct, so
 *    the default profile needs its own `WHERE integrationType IS NULL` index).
 *  - `UNIQUE (ntn)` — the same client legitimately registers one NTN with both
 *    FBR and PRA. Uniqueness moves to "one NTN belongs to one user", which no
 *    single constraint expresses; `CompanyInformationService.upsertForUser`
 *    enforces it, and the plain index below keeps that lookup cheap.
 */
export class CompanyInformationIntegrationProfiles1785500000000
  implements MigrationInterface
{
  name = "CompanyInformationIntegrationProfiles1785500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "company_information_integration_type_enum"
          AS ENUM ('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "company_information"
      ADD COLUMN IF NOT EXISTS "integrationType"
        "company_information_integration_type_enum"
    `);

    await queryRunner.query(`
      ALTER TABLE "company_information"
      DROP CONSTRAINT IF EXISTS "REL_940e4ffb0400d4461c57af3a63"
    `);
    await queryRunner.query(`
      ALTER TABLE "company_information"
      DROP CONSTRAINT IF EXISTS "UQ_0102653bc49fcea82c0e0d51646"
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        "uq_company_information_user_default"
        ON "company_information" ("userId")
        WHERE "integrationType" IS NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        "uq_company_information_user_integration"
        ON "company_information" ("userId", "integrationType")
        WHERE "integrationType" IS NOT NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_company_information_ntn"
        ON "company_information" ("ntn")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_company_information_ntn"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uq_company_information_user_integration"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uq_company_information_user_default"`,
    );

    // Integration profiles have no home in the single-row schema.
    await queryRunner.query(`
      DELETE FROM "company_information" WHERE "integrationType" IS NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "company_information" DROP COLUMN IF EXISTS "integrationType"
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "company_information_integration_type_enum"`,
    );

    await queryRunner.query(`
      ALTER TABLE "company_information"
      ADD CONSTRAINT "REL_940e4ffb0400d4461c57af3a63" UNIQUE ("userId")
    `);
    await queryRunner.query(`
      ALTER TABLE "company_information"
      ADD CONSTRAINT "UQ_0102653bc49fcea82c0e0d51646" UNIQUE ("ntn")
    `);
  }
}
