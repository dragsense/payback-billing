import type { MigrationInterface, QueryRunner } from "typeorm";

/** Plans list which integrations (FBR / PRA) a business on them may add. */
export class SubscriptionIntegrationTypes1785600000000
  implements MigrationInterface
{
  name = "SubscriptionIntegrationTypes1785600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."subscriptions_integrationtypes_enum" AS ENUM ('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "integrationTypes" "public"."subscriptions_integrationtypes_enum"[] NOT NULL DEFAULT '{}'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "integrationTypes"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."subscriptions_integrationtypes_enum"`,
    );
  }
}
