import type { MigrationInterface, QueryRunner } from "typeorm";

export class BusinessIncludeExcludeFeatures1783000000000
  implements MigrationInterface
{
  name = "BusinessIncludeExcludeFeatures1783000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "includeFeatures" "public"."subscriptions_features_enum"[] NOT NULL DEFAULT '{}'
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "excludeFeatures" "public"."subscriptions_features_enum"[] NOT NULL DEFAULT '{}'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "excludeFeatures"`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "includeFeatures"`,
    );
  }
}
