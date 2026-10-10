import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `business_integrations.posId` — the POS registration number PRA issues to a
 * business. PRA wants it on every invoice it is sent, next to the token.
 *
 * Nullable and additive: existing integrations are left as they are, and FBR
 * never reads it.
 */
export class BusinessIntegrationPosId1788000000000 implements MigrationInterface {
  name = "BusinessIntegrationPosId1788000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations"
      ADD COLUMN IF NOT EXISTS "posId" character varying(32)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_integrations" DROP COLUMN IF EXISTS "posId"
    `);
  }
}
