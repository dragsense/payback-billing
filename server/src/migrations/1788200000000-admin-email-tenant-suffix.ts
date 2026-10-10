import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Business admins lose the tenant id on their email.
 *
 * Payback held email unique globally, so a business's ADMIN user — who shares
 * an address with the business owner — was stored as
 * `admin@email.com_<tenantId>`. Email is unique per tenant here (see the
 * `platform` migration), so the suffix is only noise: it shows in the UI and is
 * not what the person types to sign in.
 *
 * Only ADMIN-level rows (`level = 2`) whose email ends in `_` + their own
 * tenant id are touched. A row is left alone when another live user in the same
 * tenant already has the bare address, since stripping it would break
 * `UQ_users_email_tenant`.
 */
export class AdminEmailTenantSuffix1788200000000 implements MigrationInterface {
  name = "AdminEmailTenantSuffix1788200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // `_` + a uuid is 37 characters.
    await queryRunner.query(`
      UPDATE "users" u
      SET "email" = left(u."email", length(u."email") - 37)
      WHERE u."level" = 2
        AND u."tenantId" IS NOT NULL
        AND right(u."email", 37) = '_' || u."tenantId"::text
        AND NOT EXISTS (
          SELECT 1 FROM "users" other
          WHERE other."id" <> u."id"
            AND other."tenantId" = u."tenantId"
            AND other."deletedAt" IS NULL
            AND other."email" = left(u."email", length(u."email") - 37)
        )
    `);
  }

  /**
   * Not reversible: once stripped, an admin who had the suffix cannot be told
   * from one created here without it. Nothing depends on the suffix, so there
   * is nothing to restore.
   */
  public async down(): Promise<void> {}
}
