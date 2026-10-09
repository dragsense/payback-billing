import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `permissions.isAllowedForBusiness` — the platform owner's decision, per
 * catalog permission, on whether businesses may be given it.
 *
 * Defaults to `true`, so every existing permission stays allowed and roles
 * and pickers behave exactly as before until one is switched off.
 */
export class BusinessPermissions1787900000000 implements MigrationInterface {
  name = "BusinessPermissions1787900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "permissions"
      ADD COLUMN IF NOT EXISTS "isAllowedForBusiness" boolean NOT NULL DEFAULT true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "permissions" DROP COLUMN IF EXISTS "isAllowedForBusiness"
    `);
  }
}
