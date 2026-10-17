import { EUserLevels } from "@payback-billing/contracts";
import type { MigrationInterface, QueryRunner } from "typeorm";
import { defaultPrivilegePermissionsForLevel } from "../common/roles/level-permissions";

/**
 * Rewrites every user's privilege bundle (`user_privileges` /
 * `user_privilege_permissions`) to exactly their level's list in
 * `level-permissions.ts`: rows the level no longer grants are deleted, missing
 * ones added, and users without a bundle get one.
 *
 * Bundles were a snapshot from the day each user was created, so older users
 * kept grants since taken away (a business owner's `users:read`, say). Direct
 * grants (`user_permissions`, roles) are not touched.
 *
 * Names with no catalog row yet are skipped — the level defaults are applied
 * at resolve time anyway (`PermissionsService.resolveForUser`).
 */
export class SyncLevelPrivileges1792000000000 implements MigrationInterface {
  name = "SyncLevelPrivileges1792000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // A live bundle for every live user, in the user's tenant.
    await queryRunner.query(`
      INSERT INTO "user_privileges" ("userId", "tenantId")
      SELECT u."id", u."tenantId" FROM "users" u
      WHERE u."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "user_privileges" up
          WHERE up."userId" = u."id" AND up."deletedAt" IS NULL
        )
    `);

    const levels = Object.values(EUserLevels).filter(
      (value): value is EUserLevels => typeof value === "number",
    );
    for (const level of levels) {
      const names = defaultPrivilegePermissionsForLevel(level);

      // Drop whatever the level no longer grants.
      await queryRunner.query(
        `
        DELETE FROM "user_privilege_permissions" upp
        USING "user_privileges" up, "users" u, "permissions" p
        WHERE upp."userPrivilegeId" = up."id"
          AND up."userId" = u."id"
          AND p."id" = upp."permissionId"
          AND u."level" = $1
          AND NOT (p."name" = ANY($2::text[]))
        `,
        [level, names],
      );

      // Add what it grants and the bundle lacks.
      await queryRunner.query(
        `
        INSERT INTO "user_privilege_permissions" ("userPrivilegeId", "permissionId", "tenantId")
        SELECT up."id", p."id", up."tenantId"
        FROM "user_privileges" up
        JOIN "users" u ON u."id" = up."userId"
        JOIN "permissions" p ON p."name" = ANY($2::text[]) AND p."deletedAt" IS NULL
        WHERE u."level" = $1 AND up."deletedAt" IS NULL
        ON CONFLICT ("userPrivilegeId", "permissionId") DO NOTHING
        `,
        [level, names],
      );
    }
  }

  public async down(): Promise<void> {
    // The old snapshots are gone by design; nothing to restore.
  }
}
