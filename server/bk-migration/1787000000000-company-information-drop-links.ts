import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `company_information` becomes a pure value table: the fields, nothing else.
 *
 * `userId` and `integrationType` both moved to `companies` — ownership as
 * `companies.userId`, and the per-authority profile as `companies.integrationId`
 * on the **seller** side, which is where a separate FBR/PRA registration
 * actually belongs. Runs last of the four because the `companies` backfill and
 * the billing backfill both read the columns it drops.
 *
 * No uniqueness comes back. An NTN may repeat across companies, owners and
 * tenants; `idx_company_information_ntn` stays as a plain lookup index. (The
 * unique constraints `REL_940e4ffb0400d4461c57af3a63` on `userId` and
 * `UQ_0102653bc49fcea82c0e0d51646` on `ntn` were already dropped by
 * `1785500000000` and must stay dropped.)
 *
 * ⚠️ `down()` rebuilds `userId` from `companies`, but
 * `uq_company_information_user_default` will **fail** for any user who now owns
 * more than one company. Collapse those first. It deliberately does not delete
 * rows to force the index through, the way `1785500000000.down()` did.
 */
export class CompanyInformationDropLinks1787000000000
  implements MigrationInterface
{
  name = "CompanyInformationDropLinks1787000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "uq_company_information_user_integration"
    `);
    await queryRunner.query(`
      DROP INDEX IF EXISTS "uq_company_information_user_default"
    `);

    await queryRunner.query(`
      ALTER TABLE "company_information"
      DROP CONSTRAINT IF EXISTS "FK_940e4ffb0400d4461c57af3a63b"
    `);
    await queryRunner.query(`
      ALTER TABLE "company_information" DROP COLUMN IF EXISTS "userId"
    `);
    await queryRunner.query(`
      ALTER TABLE "company_information"
      DROP COLUMN IF EXISTS "integrationType"
    `);
    await queryRunner.query(`
      DROP TYPE IF EXISTS "company_information_integration_type_enum"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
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
      ALTER TABLE "company_information" ADD COLUMN IF NOT EXISTS "userId" uuid
    `);

    await queryRunner.query(`
      UPDATE "company_information" ci SET "userId" = c."userId"
      FROM "companies" c
      WHERE c."companyInformationId" = ci."id" AND ci."userId" IS NULL
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "company_information"
          ADD CONSTRAINT "FK_940e4ffb0400d4461c57af3a63b"
          FOREIGN KEY ("userId") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Fails where a user now owns several companies — collapse them first.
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
  }
}
