import type { MigrationInterface, QueryRunner } from "typeorm";

const TABLES = ["business_subscriptions", "client_clientSubscriptions"];

/**
 * Business / client subscriptions: `isActive` boolean → `status`
 * (ACTIVE | CANCELLED | SUSPENDED). Inactive rows become CANCELLED.
 */
export class SubscriptionAssignmentStatus1785900000000 implements MigrationInterface {
  name = "SubscriptionAssignmentStatus1785900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "status" character varying(20) NOT NULL DEFAULT 'ACTIVE'`,
      );
      if (await queryRunner.hasColumn(table, "isActive")) {
        await queryRunner.query(
          `UPDATE "${table}" SET "status" = CASE WHEN "isActive" THEN 'ACTIVE' ELSE 'CANCELLED' END`,
        );
        await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "isActive"`);
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "isActive" boolean NOT NULL DEFAULT false`,
      );
      await queryRunner.query(
        `UPDATE "${table}" SET "isActive" = ("status" = 'ACTIVE')`,
      );
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS "status"`);
    }
  }
}
