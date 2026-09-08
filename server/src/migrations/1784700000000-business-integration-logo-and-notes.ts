import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — completes `business_integrations` mirroring `company_information`
 * field-for-field by adding the remaining `companyLogoId` (FK to
 * `uploaded_files`) and `bankNotes` fields.
 */
export class BusinessIntegrationLogoAndNotes1784700000000
  implements MigrationInterface
{
  name = "BusinessIntegrationLogoAndNotes1784700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "companyLogoId" uuid,
      ADD COLUMN IF NOT EXISTS "bankNotes" text
    `);
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD CONSTRAINT "FK_business_integrations_companyLogoId"
      FOREIGN KEY ("companyLogoId") REFERENCES "uploaded_files"("id")
      ON DELETE SET NULL ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      DROP CONSTRAINT IF EXISTS "FK_business_integrations_companyLogoId"
    `);
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      DROP COLUMN IF EXISTS "bankNotes",
      DROP COLUMN IF EXISTS "companyLogoId"
    `);
  }
}
