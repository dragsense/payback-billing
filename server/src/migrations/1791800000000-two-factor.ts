import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Two-factor sign-in: a settings row per person (`user_two_factor`, email
 * codes on by default — a person without a row yet counts as on), and the
 * OTP table grows what a second step needs — codes stored hashed (so wider
 * and nullable), attempts counted in the database, resends tracked in place.
 * Codes still open at deploy are plaintext and stop matching; they expire in
 * minutes and can be resent.
 */
export class TwoFactor1791800000000 implements MigrationInterface {
  name = "TwoFactor1791800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_two_factor" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenantId" uuid, "createdByUserId" uuid, "updatedByUserId" uuid, "deletedByUserId" uuid, "deletedAt" TIMESTAMP WITH TIME ZONE, "userId" uuid NOT NULL, "emailOtpEnabled" boolean NOT NULL DEFAULT true, "emailOtpEnabledAt" TIMESTAMP WITH TIME ZONE, "totpEnabled" boolean NOT NULL DEFAULT false, "totpEnabledAt" TIMESTAMP WITH TIME ZONE, "totpSecret" text, "totpPendingSecret" text, "totpLastStep" bigint, "preferredMethod" character varying(20), "recoveryCodes" text array NOT NULL DEFAULT '{}', "recoveryCodesGeneratedAt" TIMESTAMP WITH TIME ZONE, "failedAttempts" integer NOT NULL DEFAULT 0, "lockedUntil" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_user_two_factor" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_user_two_factor_user" ON "user_two_factor" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_two_factor_tenant" ON "user_two_factor" ("tenantId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_two_factor" ADD CONSTRAINT "FK_user_two_factor_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ALTER COLUMN "code" TYPE character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ALTER COLUMN "code" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ADD "attempts" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ADD "sendCount" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ADD "lastSentAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "auth_otp_codes" DROP COLUMN "lastSentAt"`);
    await queryRunner.query(`ALTER TABLE "auth_otp_codes" DROP COLUMN "sendCount"`);
    await queryRunner.query(`ALTER TABLE "auth_otp_codes" DROP COLUMN "attempts"`);
    await queryRunner.query(`DELETE FROM "auth_otp_codes" WHERE "code" IS NULL OR length("code") > 10`);
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ALTER COLUMN "code" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_otp_codes" ALTER COLUMN "code" TYPE character varying(10)`,
    );
    await queryRunner.query(`DROP TABLE "user_two_factor"`);
  }
}
