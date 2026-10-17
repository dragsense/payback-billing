import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * At most one platform owner (`level = 0`), enforced by the database as the
 * platform business already is (`uq_businesses_is_platform`). Soft-deleted
 * rows count too: the platform owner is never deleted, and a second one must
 * never appear beside a deleted first.
 *
 * Fails on purpose if a database already holds two — that has to be resolved
 * by hand rather than guessed here.
 */
export class PlatformOwnerUnique1791300000000 implements MigrationInterface {
  name = "PlatformOwnerUnique1791300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_platform_owner" ON "users" ("level") WHERE "level" = 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_users_platform_owner"`);
  }
}
