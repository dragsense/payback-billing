import type { MigrationInterface, QueryRunner } from "typeorm";

/** Marks the rows copied here, so `down` removes exactly those. */
const COPIED_SETTINGS_MARK = "Copied from the owner's user settings";

/**
 * Currency, sales switches and invoice numbering move from each business
 * owner's user id onto the business (the platform owner's onto the platform
 * business). Payback saved them under the admin user inside the business's
 * tenant, which is usually not `businesses.userId` (the global login), so
 * each key is taken from `userId` first, else the tenant's oldest admin that
 * has it. Copies only: a key the business already has wins, and the old user
 * rows stay — nothing reads them any more.
 */
export class BusinessSettings1791100000000 implements MigrationInterface {
  name = "BusinessSettings1791100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const copy = (keyExpr: string, where: string) =>
      queryRunner.query(
        `
        WITH owners AS (
          SELECT b."id"::text AS "businessId", b."tenantId",
            b."userId"::text AS "ownerId", 0 AS "rank",
            b."createdAt" AS "since"
          FROM "businesses" b
          WHERE b."deletedAt" IS NULL AND b."userId" IS NOT NULL
          UNION ALL
          SELECT b."id"::text, b."tenantId", u."id"::text, 1, u."createdAt"
          FROM "businesses" b
          JOIN "users" u ON u."tenantId" = b."tenantId" AND u."level" = 2
            AND u."deletedAt" IS NULL
          WHERE b."deletedAt" IS NULL
        )
        INSERT INTO "settings"
          ("entityId", "key", "value", "type", "description", "tenantId",
           "isPublic", "isEditable")
        SELECT DISTINCT ON (o."businessId", ${keyExpr})
          o."businessId", ${keyExpr}, s."value", s."type", $1,
          o."tenantId", false, true
        FROM owners o
        JOIN "settings" s ON s."entityId" = o."ownerId"
        WHERE s."deletedAt" IS NULL AND ${where}
        ORDER BY o."businessId", ${keyExpr}, o."rank", o."since"
        ON CONFLICT ("entityId", "key") DO NOTHING
      `,
        [COPIED_SETTINGS_MARK],
      );

    await copy(`s."key"`, `s."key" LIKE 'currency.%'`);
    await copy(`s."key"`, `s."key" LIKE 'sales.%'`);
    // Legacy numbering, renamed to where the sales settings keep it.
    await copy(
      `'sales.invoiceNumbering.' || substring(s."key" from 9)`,
      `s."key" LIKE 'billing.%'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "settings" WHERE "description" = $1`, [
      COPIED_SETTINGS_MARK,
    ]);
  }
}
