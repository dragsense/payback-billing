import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Additive — `business_integrations` is new for payback-billing (no old
 * Payback equivalent), so it can carry its own company/tax profile per
 * integration (a business may have separate FBR vs PRA registrations),
 * mirroring `company_information` field-for-field.
 */
export class BusinessIntegrationCompanyFields1784300000000
  implements MigrationInterface
{
  name = "BusinessIntegrationCompanyFields1784300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "ntn" character varying(50),
      ADD COLUMN IF NOT EXISTS "companyName" character varying(255),
      ADD COLUMN IF NOT EXISTS "companyAddress" text,
      ADD COLUMN IF NOT EXISTS "companyPhoneNumber" character varying(20),
      ADD COLUMN IF NOT EXISTS "companyProvince" text,
      ADD COLUMN IF NOT EXISTS "companyCountry" text,
      ADD COLUMN IF NOT EXISTS "isRegistered" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      DROP COLUMN IF EXISTS "isRegistered",
      DROP COLUMN IF EXISTS "companyCountry",
      DROP COLUMN IF EXISTS "companyProvince",
      DROP COLUMN IF EXISTS "companyPhoneNumber",
      DROP COLUMN IF EXISTS "companyAddress",
      DROP COLUMN IF EXISTS "companyName",
      DROP COLUMN IF EXISTS "ntn"
    `);
  }
}
