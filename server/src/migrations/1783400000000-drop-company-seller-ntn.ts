import type { MigrationInterface, QueryRunner } from "typeorm";

export class DropCompanySellerNtn1783400000000 implements MigrationInterface {
  name = "DropCompanySellerNtn1783400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "company_information" DROP CONSTRAINT IF EXISTS "UQ_c1f8bc7b6c6ab38479d0feda446"`,
    );
    await queryRunner.query(
      `ALTER TABLE "company_information" DROP COLUMN IF EXISTS "sellerNtn"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "company_information" ADD COLUMN IF NOT EXISTS "sellerNtn" character varying(50)`,
    );
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "company_information"
          ADD CONSTRAINT "UQ_c1f8bc7b6c6ab38479d0feda446" UNIQUE ("sellerNtn");
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
  }
}
