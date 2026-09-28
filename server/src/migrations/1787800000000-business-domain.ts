import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `businesses.subdomain` becomes `businesses.domain`, because it now holds two
 * kinds of value.
 *
 * Payback served every business at `<label>.<platform domain>`, so a single
 * label was all it stored. A business may now instead point a domain it owns at
 * the app, so the column holds **either**:
 *
 *  - a bare label — `acme` — served at `acme.<platform domain>`
 *  - a whole domain — `acme.com`, `shop.acme.com` — served as itself
 *
 * A **rename**, not a drop and add: every existing value is a valid label and
 * stays exactly as it was. The column widens to 253 characters, the maximum
 * length of a DNS name, since a full domain no longer fits a single label.
 *
 * `subscriptions.supportsCustomDomain` is what entitles a business to the second
 * form. Existing plans default to `false`, so nobody silently gains the feature.
 */
export class BusinessDomain1787800000000 implements MigrationInterface {
  name = "BusinessDomain1787800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'subdomain')
           AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'domain') THEN
          ALTER TABLE "businesses" RENAME COLUMN "subdomain" TO "domain";
        END IF;
      END $$;
    `);

    // A full domain does not fit a single label's 63 characters.
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ALTER COLUMN "domain" TYPE character varying(253)
    `);

    // Postgres keeps the old index name through a column rename.
    await queryRunner.query(`
      ALTER INDEX IF EXISTS "idx_business_subdomain" RENAME TO "idx_business_domain"
    `);
    // The initial also put a plain UNIQUE constraint on the column, which the
    // rename carried over under its original name. The named index is enough.
    await queryRunner.query(`
      ALTER TABLE "businesses"
      DROP CONSTRAINT IF EXISTS "UQ_88ff87b03c7ac3c03b50cdff6d8"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_business_domain"
        ON "businesses" ("domain")
    `);

    await queryRunner.query(`
      ALTER TABLE "subscriptions"
      ADD COLUMN IF NOT EXISTS "supportsCustomDomain" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "supportsCustomDomain"
    `);

    // Anything longer than a label cannot go back into the old column, and
    // anything with a dot was never a subdomain. Clear those rather than fail —
    // they are businesses on their own domain, which the old schema cannot hold.
    await queryRunner.query(`
      UPDATE "businesses" SET "domain" = NULL
      WHERE "domain" LIKE '%.%' OR length("domain") > 63
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ALTER COLUMN "domain" TYPE character varying(255)
    `);
    await queryRunner.query(`
      ALTER INDEX IF EXISTS "idx_business_domain" RENAME TO "idx_business_subdomain"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "businesses"
          ADD CONSTRAINT "UQ_88ff87b03c7ac3c03b50cdff6d8" UNIQUE ("domain");
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'businesses' AND column_name = 'domain') THEN
          ALTER TABLE "businesses" RENAME COLUMN "domain" TO "subdomain";
        END IF;
      END $$;
    `);
  }
}
