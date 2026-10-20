import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A company gets an email of its own, printed on invoices apart from its
 * owner's. Existing companies start with their owner user's email.
 */
export class CompanyEmail1792500000000 implements MigrationInterface {
  name = "CompanyEmail1792500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "companyEmail" character varying(255)
    `);
    await queryRunner.query(`
      UPDATE "companies" c
      SET "companyEmail" = u."email"
      FROM "users" u
      WHERE u."id" = c."userId"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "companies" DROP COLUMN IF EXISTS "companyEmail"`,
    );
  }
}
