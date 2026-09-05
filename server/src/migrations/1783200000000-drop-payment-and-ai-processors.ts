import { MigrationInterface, QueryRunner } from "typeorm";

export class DropPaymentAndAiProcessors1783200000000
  implements MigrationInterface
{
  name = "DropPaymentAndAiProcessors1783200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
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
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_processors"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."payment_processors_type_enum"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_processors"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."ai_processors_type_enum"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."ai_processors_type_enum" AS ENUM('openai', 'aws_bedrock', 'anthropic', 'google_ai', 'azure_openai', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ai_processors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenantId" uuid, "createdByUserId" uuid, "updatedByUserId" uuid, "deletedByUserId" uuid, "deletedAt" TIMESTAMP WITH TIME ZONE, "type" "public"."ai_processors_type_enum" NOT NULL, "enabled" boolean NOT NULL DEFAULT false, "description" text, CONSTRAINT "UQ_7f21f1b455fb9d7ee57550bc4a2" UNIQUE ("type"), CONSTRAINT "PK_0ffe667792a4fc3280e40150783" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1f640f50d6fe052749a86017a6" ON "ai_processors" ("tenantId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_processors_type_enum" AS ENUM('stripe', 'paysafe')`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_processors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenantId" uuid, "createdByUserId" uuid, "updatedByUserId" uuid, "deletedByUserId" uuid, "deletedAt" TIMESTAMP WITH TIME ZONE, "type" "public"."payment_processors_type_enum" NOT NULL, "enabled" boolean NOT NULL DEFAULT false, "description" text, CONSTRAINT "UQ_7d8b9e50eb1c3ad909dca987900" UNIQUE ("type"), CONSTRAINT "PK_bcc9b029b58357b1637f9005dd6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_eb327d0ed5b71f835ea40b5543" ON "payment_processors" ("tenantId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD "paymentProcessorId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD "aiProcessorId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD CONSTRAINT "FK_b6816e51f7e0b08c6c3c2cabd9a" FOREIGN KEY ("paymentProcessorId") REFERENCES "payment_processors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD CONSTRAINT "FK_574fb3d37cd09b603ee5ac7f1a9" FOREIGN KEY ("aiProcessorId") REFERENCES "ai_processors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }
}
