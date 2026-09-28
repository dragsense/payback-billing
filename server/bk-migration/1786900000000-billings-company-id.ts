import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A billing names a **company**, not a person.
 *
 * `recipientUserId` pointed at a user and the invoice's buyer identity was then
 * reconstructed as "that user's company, for this integration, else the
 * default". With `companyId` the invoice carries the company it actually bills,
 * so the submission, the PDF and the Excel backup all stop guessing. Everything
 * that genuinely needs the login account — the paid email, the "can't pay your
 * own invoice" check, the client dashboard — hops through `company.userId`.
 *
 * Backfill prefers the recipient's client-scoped company, and within that the
 * row that used to be the default profile (`integrationType IS NULL`) — which
 * is why this has to run before `1787000000000` drops that column.
 *
 * ⚠️ `down()` is lossy: a billing whose recipient had no company keeps
 * `companyId` NULL and loses its recipient for good. Dump
 * `billings(id, recipientUserId)` before running, and size the loss first with
 * the pre-flight query in the release notes.
 */
export class BillingsCompanyId1786900000000 implements MigrationInterface {
  name = "BillingsCompanyId1786900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "companyId" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billings"
          ADD CONSTRAINT "FK_billings_companyId"
          FOREIGN KEY ("companyId") REFERENCES "companies"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      UPDATE "billings" b SET "companyId" = c."id"
      FROM (
        SELECT DISTINCT ON (c."userId") c."id", c."userId"
        FROM "companies" c
        JOIN "company_information" ci ON ci."id" = c."companyInformationId"
        WHERE c."deletedAt" IS NULL AND ci."deletedAt" IS NULL
        ORDER BY c."userId",
                 (c."clientId" IS NULL) ASC,
                 (ci."integrationType" IS NOT NULL) ASC,
                 c."createdAt" ASC,
                 c."id" ASC
      ) c
      WHERE b."recipientUserId" = c."userId" AND b."companyId" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_billings_companyId"
        ON "billings" ("companyId")
    `);

    await queryRunner.query(`
      ALTER TABLE "billings"
      DROP CONSTRAINT IF EXISTS "FK_a79b7c242cb204aa7e47c5f8f54"
    `);
    await queryRunner.query(`
      ALTER TABLE "billings" DROP COLUMN IF EXISTS "recipientUserId"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "recipientUserId" uuid
    `);
    // Only billings that got a company back can name a recipient again.
    await queryRunner.query(`
      UPDATE "billings" b SET "recipientUserId" = c."userId"
      FROM "companies" c
      WHERE b."companyId" = c."id" AND b."recipientUserId" IS NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billings"
          ADD CONSTRAINT "FK_a79b7c242cb204aa7e47c5f8f54"
          FOREIGN KEY ("recipientUserId") REFERENCES "users"("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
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
