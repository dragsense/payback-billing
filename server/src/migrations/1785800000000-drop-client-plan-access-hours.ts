import type { MigrationInterface, QueryRunner } from "typeorm";

/** Client plans no longer carry access hours (access features stay). */
export class DropClientPlanAccessHours1785800000000 implements MigrationInterface {
  name = "DropClientPlanAccessHours1785800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "clientSubscriptions" DROP COLUMN IF EXISTS "accessHours"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "clientSubscriptions" ADD COLUMN IF NOT EXISTS "accessHours" jsonb`,
    );
  }
}
