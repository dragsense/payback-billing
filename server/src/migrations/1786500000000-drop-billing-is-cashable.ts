import type { MigrationInterface, QueryRunner } from "typeorm";

/** Every billing is cashable — the flag carried no information, so it goes. */
export class DropBillingIsCashable1786500000000 implements MigrationInterface {
  name = "DropBillingIsCashable1786500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings"
      DROP COLUMN IF EXISTS "isCashable"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billings"
      ADD COLUMN IF NOT EXISTS "isCashable" boolean NOT NULL DEFAULT true
    `);
  }
}
