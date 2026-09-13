import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Email is unique per tenant instead of per `(email, level)`:
 * - users without a tenant (platform owner, business owners) stay globally
 *   unique by email;
 * - inside a tenant each email appears once, but the same email may exist in
 *   different tenants — a business owner and its paired ADMIN row share one
 *   email, and a person can be a client of several businesses.
 * Soft-deleted rows don't hold the email.
 *
 * Also undoes the short-lived `<tenantId>_<email>` format on paired ADMIN rows.
 */
export class UsersEmailUniquePerTenant1786600000000 implements MigrationInterface {
  name = "UsersEmailUniquePerTenant1786600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "users"
      SET "email" = regexp_replace("email", '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}_', '')
      WHERE "email" ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}_'
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_level"`);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_no_tenant"
      ON "users" ("email")
      WHERE "tenantId" IS NULL AND "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_tenant"
      ON "users" ("email", "tenantId")
      WHERE "tenantId" IS NOT NULL AND "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_tenant"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_no_tenant"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_level" ON "users" ("email", "level")
    `);
  }
}
