import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The filing catalogues — HS codes, item serial numbers, tax rates, SROs, units
 * of measure and sale types.
 *
 * Payback hardcoded these as TypeScript constants, so there is nothing to carry
 * across; they are seeded on boot (`SEED_ENABLED`) and then editable per tenant.
 * `isSystem` marks a seeded row, so a tenant's own additions survive a reseed.
 *
 * `sale_types` carries three extra columns because a sale type also decides the
 * FBR scenario id a submission is filed under, and that differs by whether the
 * buyer is registered.
 *
 * `countries` and `provinces` are new: Payback kept country as free text and
 * provinces as a hardcoded list, so a province could not be tied to a country.
 * `provinces.countryId` is what lets the province picker follow the country
 * chosen above it. The seeded province spellings are copied verbatim from
 * Payback — the tax authority matches them literally.
 */
export class Lookups1787600000000 implements MigrationInterface {
  name = "Lookups1787600000000";

  private readonly base = `
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "tenantId" uuid,
      "createdByUserId" uuid,
      "updatedByUserId" uuid,
      "deletedByUserId" uuid,
      "deletedAt" TIMESTAMP WITH TIME ZONE,
      "value" character varying(255) NOT NULL,
      "isSystem" boolean NOT NULL DEFAULT false`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ["hs_codes", "item_nos", "rates", "sros", "uoms"]) {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS "${table}" (${this.base},
          CONSTRAINT "PK_${table}" PRIMARY KEY ("id")
        )
      `);
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS "idx_${table}_tenantId" ON "${table}" ("tenantId")
      `);
      // One entry per value per tenant; a seeded row and a tenant's own edit of
      // the same value would otherwise both show in the picker.
      await queryRunner.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "uq_${table}_tenant_value"
          ON "${table}" ("tenantId", "value") WHERE "deletedAt" IS NULL
      `);
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sale_types" (${this.base},
        "registeredSerialNo" character varying(50),
        "unregisteredSerialNo" character varying(50),
        "rule" character varying(20),
        CONSTRAINT "PK_sale_types" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_sale_types_tenantId"
        ON "sale_types" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_sale_types_tenant_value"
        ON "sale_types" ("tenantId", "value") WHERE "deletedAt" IS NULL
    `);

    // Countries behave like any other catalogue.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "countries" (${this.base},
        CONSTRAINT "PK_countries" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_countries_tenantId" ON "countries" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_countries_tenant_value"
        ON "countries" ("tenantId", "value") WHERE "deletedAt" IS NULL
    `);

    // Provinces belong to a country, so they are unique per country rather than
    // globally — two countries may legitimately share a province name.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "provinces" (${this.base},
        "countryId" uuid,
        CONSTRAINT "PK_provinces" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "provinces"
          ADD CONSTRAINT "FK_provinces_countryId"
          FOREIGN KEY ("countryId") REFERENCES "countries"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_provinces_tenantId" ON "provinces" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_provinces_countryId" ON "provinces" ("countryId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_provinces_country_value"
        ON "provinces" ("countryId", "value") WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      "provinces",
      "countries",
      "sale_types",
      "uoms",
      "sros",
      "rates",
      "item_nos",
      "hs_codes",
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
  }
}
