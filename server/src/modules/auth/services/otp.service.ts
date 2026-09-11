import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EOtpPurpose, type IOtpChallenge } from "@payback-billing/contracts";
import type { AuthConfig } from "../../../config";
import { UserEntity } from "../../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { AuthMailService } from "./auth-mail.service";
import { OtpCodeEntity } from "../entities/otp-code.entity";
import { generateOtpCode } from "../utils/auth-crypto";

const OTP_QUERY: EntityQueryConfig = {
  alias: "otp",
  restrictedFields: ["code"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

/** Minimum gap between a code being sent and resent. */
const RESEND_COOLDOWN_MS = 30_000;

@Injectable()
export class OtpService {
  private readonly auth: AuthConfig;
  private readonly attempts = new Map<string, number>();
  private readonly otps: IBoundEntityService<OtpCodeEntity>;

  constructor(
    entityService: EntityService,
    private readonly authMail: AuthMailService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    this.otps = entityService.bind(OtpCodeEntity, OTP_QUERY);
  }

  async createChallenge(
    user: UserEntity,
    purpose: EOtpPurpose,
  ): Promise<IOtpChallenge> {
    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + this.auth.otpTtlMs);
    const row = await this.otps.create({
      userId: user.id,
      code,
      purpose,
      deviceId: null,
      expiresAt,
      isUsed: false,
    });
    void this.authMail.sendOtp(user, purpose, code);
    this.attempts.delete(row.id);

    return {
      challengeId: row.id,
      purpose,
      expiresAt: expiresAt.toISOString(),
      message: "If an account exists for that email, an OTP was sent.",
    };
  }

  /**
   * Send a fresh code for an open challenge — the old challenge is closed and
   * a new one (new id, new expiry) replaces it. Throttled per challenge.
   */
  async resendChallenge(challengeId: string): Promise<IOtpChallenge> {
    const row = await this.otps.get(challengeId, {
      access: [],
      _relations: ["user"],
    });
    if (!row || !row.user || row.isUsed || !row.user.isActive) {
      throw new BadRequestException("This code can no longer be resent");
    }
    if (Date.now() - row.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw new BadRequestException("Please wait a moment before resending");
    }
    await this.otps.update(row.id, { isUsed: true });
    this.attempts.delete(row.id);
    return this.createChallenge(row.user, row.purpose as EOtpPurpose);
  }

  async verifyChallenge(input: {
    challengeId: string;
    code: string;
    expectedPurpose: EOtpPurpose;
  }): Promise<{ user: UserEntity }> {
    const row = await this.otps.get(input.challengeId, {
      access: [],
      _relations: ["user"],
    });
    if (!row || !row.user) {
      throw new BadRequestException("Invalid or expired code");
    }
    if (row.isUsed || row.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException("Invalid or expired code");
    }
    if (row.purpose !== input.expectedPurpose) {
      throw new BadRequestException("Invalid challenge purpose");
    }

    const tries = (this.attempts.get(row.id) ?? 0) + 1;
    this.attempts.set(row.id, tries);
    if (tries > this.auth.otpMaxAttempts) {
      await this.otps.update(row.id, { isUsed: true });
      throw new BadRequestException("Too many attempts");
    }

    if (row.code !== input.code.trim()) {
      throw new BadRequestException("Invalid or expired code");
    }

    await this.otps.update(row.id, { isUsed: true });
    this.attempts.delete(row.id);

    if (!row.user.isActive) {
      throw new BadRequestException("Account inactive");
    }
    return { user: row.user };
  }
}
