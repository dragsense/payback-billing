import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Every user now sits in a tenant (the platform business's for the platform
 * owner and business owners), so the "unique email among tenant-less users"
 * index covers no rows. Email uniqueness is `UQ_users_email_tenant` alone.
 */
export class DropUsersEmailNoTenant1791400000000 implements MigrationInterface {
  name = "DropUsersEmailNoTenant1791400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_no_tenant"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_no_tenant" ON "users" ("email") WHERE "tenantId" IS NULL AND "deletedAt" IS NULL`,
    );
  }
}
