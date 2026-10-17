import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Website leads (`contacts`): the public "get access" form stores each
 * submission in the platform's tenant, so the platform owner can work them.
 */
export class Contacts1791900000000 implements MigrationInterface {
  name = "Contacts1791900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."contacts_status_enum" AS ENUM('new', 'contacted', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "contacts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenantId" uuid, "createdByUserId" uuid, "updatedByUserId" uuid, "deletedByUserId" uuid, "deletedAt" TIMESTAMP WITH TIME ZONE, "firstName" character varying(100) NOT NULL, "lastName" character varying(100) NOT NULL DEFAULT '', "email" character varying(255) NOT NULL, "phone" character varying(50) NOT NULL DEFAULT '', "businessName" character varying(255) NOT NULL DEFAULT '', "plan" character varying(100) NOT NULL DEFAULT '', "message" text NOT NULL DEFAULT '', "status" "public"."contacts_status_enum" NOT NULL DEFAULT 'new', CONSTRAINT "PK_contacts" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_contacts_tenant" ON "contacts" ("tenantId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "contacts"`);
    await queryRunner.query(`DROP TYPE "public"."contacts_status_enum"`);
  }
}
