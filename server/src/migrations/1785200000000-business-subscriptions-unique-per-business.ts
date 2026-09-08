import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A business may only ever have one `business_subscriptions` row — plan
 * changes now go through `activate`/`upgrade`/`cancel` on that single row
 * instead of inserting a new one (assignment history stays in
 * `business_subscription_history`). Businesses that already accumulated more
 * than one non-deleted row are collapsed here to their active row (or, if
 * none is active, their most recently updated row) before the constraint is
 * added.
 */
export class BusinessSubscriptionsUniquePerBusiness1785200000000
  implements MigrationInterface
{
  name = "BusinessSubscriptionsUniquePerBusiness1785200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "business_subscriptions"
      SET "deletedAt" = now()
      WHERE "deletedAt" IS NULL
      AND "id" NOT IN (
        SELECT DISTINCT ON ("businessId") "id"
        FROM "business_subscriptions"
        WHERE "deletedAt" IS NULL
        ORDER BY "businessId", "isActive" DESC, "updatedAt" DESC
      )
    `);
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_de293c6b39e0bf7babf6d137cf"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_business_subscriptions_businessId"
      ON "business_subscriptions" ("businessId")
      WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_business_subscriptions_businessId"
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_de293c6b39e0bf7babf6d137cf"
      ON "business_subscriptions" ("businessId", "subscriptionId")
    `);
  }
}
