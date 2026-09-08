import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `auth_api_keys` table for ApiKeyEntity (server/src/common/api-keys) —
 * shipped in fbf3f40 without a migration, so the table never existed.
 */
export class AuthApiKeys1785100000000 implements MigrationInterface {
  name = "AuthApiKeys1785100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "auth_api_keys" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "userId" uuid NOT NULL,
        "name" character varying(80) NOT NULL,
        "keyPrefix" character varying(32) NOT NULL,
        "keyHash" character varying(128) NOT NULL,
        "scopes" text,
        "expiresAt" TIMESTAMP WITH TIME ZONE,
        "lastUsedAt" TIMESTAMP WITH TIME ZONE,
        "revokedAt" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_auth_api_keys_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_auth_api_keys_tenant" ON "auth_api_keys" ("tenantId")`);
    await queryRunner.query(`CREATE INDEX "IDX_auth_api_keys_userId" ON "auth_api_keys" ("userId")`);
    await queryRunner.query(`CREATE INDEX "IDX_auth_api_keys_keyPrefix" ON "auth_api_keys" ("keyPrefix")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_auth_api_keys_keyHash" ON "auth_api_keys" ("keyHash")`);
    await queryRunner.query(`
      ALTER TABLE "auth_api_keys" ADD CONSTRAINT "FK_auth_api_keys_userId"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_api_keys"`);
  }
}
