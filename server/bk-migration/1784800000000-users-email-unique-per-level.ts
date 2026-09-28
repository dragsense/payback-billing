import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Relax `users.email` from a global unique constraint to unique-per-level so
 * a business's SUPER_ADMIN and its paired ADMIN row can share one email
 * (and one password hash) while logging in as different roles depending on
 * the host (main domain vs. business subdomain).
 */
export class UsersEmailUniquePerLevel1784800000000
  implements MigrationInterface
{
  name = "UsersEmailUniquePerLevel1784800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "UQ_97672ac88f789774dd47f7c8be3"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_level" ON "users" ("email", "level")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_users_email_level"
    `);
    await queryRunner.query(`
      ALTER TABLE "users" ADD CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email")
    `);
  }
}
