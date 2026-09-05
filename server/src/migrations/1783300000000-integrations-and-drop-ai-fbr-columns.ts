import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Integrations model + cleanup:
 * - ensure business include/exclude feature columns
 * - drop defaultAiModel, signupFee, company fbrToken, billing FBR columns
 * - create business_integrations + billing_integration_statuses with backfill
 */
export class IntegrationsAndDropAiFbrColumns1783300000000
  implements MigrationInterface
{
  name = "IntegrationsAndDropAiFbrColumns1783300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "includeFeatures" "public"."subscriptions_features_enum"[] NOT NULL DEFAULT '{}'
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN IF NOT EXISTS "excludeFeatures" "public"."subscriptions_features_enum"[] NOT NULL DEFAULT '{}'
    `);

    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "defaultAiModel"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "signupFee"`,
    );

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."business_integrations_type_enum" AS ENUM('FBR', 'PRA');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."billing_integration_statuses_status_enum" AS ENUM('SUBMITTED', 'SKIPPED', 'FAILED');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE "business_integrations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "businessId" uuid NOT NULL,
        "type" "public"."business_integrations_type_enum" NOT NULL,
        "isEnabled" boolean NOT NULL DEFAULT true,
        "token" character varying(512),
        CONSTRAINT "PK_business_integrations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_business_integrations_business"
          FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_business_integrations_business_type"
       ON "business_integrations" ("businessId", "type")
       WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_business_integrations_tenant" ON "business_integrations" ("tenantId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "billing_integration_statuses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "billingId" uuid NOT NULL,
        "type" "public"."business_integrations_type_enum" NOT NULL,
        "status" "public"."billing_integration_statuses_status_enum" NOT NULL,
        "submittedAt" TIMESTAMP WITH TIME ZONE,
        "invoices" jsonb,
        CONSTRAINT "PK_billing_integration_statuses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_billing_integration_statuses_billing"
          FOREIGN KEY ("billingId") REFERENCES "billings"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_billing_integration_statuses_billing_type"
       ON "billing_integration_statuses" ("billingId", "type")
       WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_billing_integration_statuses_tenant"
       ON "billing_integration_statuses" ("tenantId")`,
    );

    // Backfill FBR tokens from company_information → business_integrations
    await queryRunner.query(`
      INSERT INTO "business_integrations" (
        "id", "createdAt", "updatedAt", "tenantId", "businessId", "type", "isEnabled", "token"
      )
      SELECT
        uuid_generate_v4(),
        now(),
        now(),
        b."tenantId",
        b."id",
        'FBR'::"public"."business_integrations_type_enum",
        true,
        ci."fbrToken"
      FROM "company_information" ci
      INNER JOIN "businesses" b ON b."userId" = ci."userId" AND b."deletedAt" IS NULL
      WHERE ci."fbrToken" IS NOT NULL
        AND ci."fbrToken" <> ''
        AND ci."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "business_integrations" bi
          WHERE bi."businessId" = b."id"
            AND bi."type" = 'FBR'
            AND bi."deletedAt" IS NULL
        )
    `);

    // Backfill billing FBR status rows
    await queryRunner.query(`
      INSERT INTO "billing_integration_statuses" (
        "id", "createdAt", "updatedAt", "tenantId", "billingId", "type", "status", "submittedAt", "invoices"
      )
      SELECT
        uuid_generate_v4(),
        now(),
        now(),
        bil."tenantId",
        bil."id",
        'FBR'::"public"."business_integrations_type_enum",
        bil."fbrStatus"::text::"public"."billing_integration_statuses_status_enum",
        bil."fbrSubmittedAt",
        bil."fbrInvoices"
      FROM "billings" bil
      WHERE bil."fbrStatus" IS NOT NULL
        AND bil."deletedAt" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "billing_integration_statuses" s
          WHERE s."billingId" = bil."id"
            AND s."type" = 'FBR'
            AND s."deletedAt" IS NULL
        )
    `);

    await queryRunner.query(
      `ALTER TABLE "company_information" DROP COLUMN IF EXISTS "fbrToken"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrStatus"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrSubmittedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" DROP COLUMN IF EXISTS "fbrInvoices"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billings_fbrstatus_enum"`,
    );

    // Leftover processor FKs from old dumps (migration 178320 may have been skipped after restore)
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP CONSTRAINT IF EXISTS "FK_b6816e51f7e0b08c6c3c2cabd9a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP CONSTRAINT IF EXISTS "FK_574fb3d37cd09b603ee5ac7f1a9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "paymentProcessorId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN IF EXISTS "aiProcessorId"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "paymentProcessorId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "aiProcessorId" uuid`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."billings_fbrstatus_enum" AS ENUM('SUBMITTED', 'SKIPPED', 'FAILED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "fbrStatus" "public"."billings_fbrstatus_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "fbrSubmittedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "billings" ADD COLUMN IF NOT EXISTS "fbrInvoices" jsonb`,
    );

    await queryRunner.query(`
      UPDATE "billings" bil SET
        "fbrStatus" = s."status"::text::"public"."billings_fbrstatus_enum",
        "fbrSubmittedAt" = s."submittedAt",
        "fbrInvoices" = s."invoices"
      FROM "billing_integration_statuses" s
      WHERE s."billingId" = bil."id" AND s."type" = 'FBR' AND s."deletedAt" IS NULL
    `);

    await queryRunner.query(
      `ALTER TABLE "company_information" ADD COLUMN IF NOT EXISTS "fbrToken" character varying(512)`,
    );
    await queryRunner.query(`
      UPDATE "company_information" ci SET "fbrToken" = bi."token"
      FROM "business_integrations" bi
      INNER JOIN "businesses" b ON b."id" = bi."businessId"
      WHERE bi."type" = 'FBR'
        AND bi."deletedAt" IS NULL
        AND b."userId" = ci."userId"
        AND bi."token" IS NOT NULL
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "billing_integration_statuses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "business_integrations"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."billing_integration_statuses_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."business_integrations_type_enum"`,
    );

    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "signupFee" numeric(10,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "defaultAiModel" character varying(128)`,
    );
  }
}
