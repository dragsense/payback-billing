import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * API keys become a plan feature: a business may hold keys only while its
 * active subscription includes `api_keys`.
 */
export class ApiKeysFeature1791500000000 implements MigrationInterface {
  name = "ApiKeysFeature1791500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "subscriptions_features_enum" ADD VALUE IF NOT EXISTS 'api_keys'`,
    );
  }

  public async down(): Promise<void> {
    // Postgres cannot drop an enum value; an unused `api_keys` is harmless.
  }
}
