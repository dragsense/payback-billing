import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Per-person portal rights.
 *
 * - `staff.portalAccess` / `clients.portalAccess` — whether that staff member or
 *   client may use the business portal at all. Defaults to **on**, so everyone
 *   who can sign in today still can.
 * - `clients.canCancelSubscription` — whether the client may cancel their own
 *   subscription from the portal. Defaults to **off**: until a business turns
 *   it on for a client, only the business cancels.
 *
 * Additive: no existing row changes meaning.
 */
export class PortalAccess1788300000000 implements MigrationInterface {
  name = "PortalAccess1788300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "staff"
      ADD COLUMN IF NOT EXISTS "portalAccess" boolean NOT NULL DEFAULT true
    `);
    await queryRunner.query(`
      ALTER TABLE "clients"
      ADD COLUMN IF NOT EXISTS "portalAccess" boolean NOT NULL DEFAULT true
    `);
    await queryRunner.query(`
      ALTER TABLE "clients"
      ADD COLUMN IF NOT EXISTS "canCancelSubscription" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "canCancelSubscription"
    `);
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "portalAccess"
    `);
    await queryRunner.query(`
      ALTER TABLE "staff" DROP COLUMN IF EXISTS "portalAccess"
    `);
  }
}
