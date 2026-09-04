import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { EOtpPurpose, type IOtpChallenge } from "@payback-billing/contracts";
import { Repository } from "typeorm";
import type { AuthConfig } from "../../../config";
import { MailService } from "../../../common/email";
import { UserEntity } from "../../../common/base";
import { OtpCodeEntity } from "../entities/otp-code.entity";
import { generateOtpCode } from "../utils/auth-crypto";

@Injectable()
export class OtpService {
  private readonly auth: AuthConfig;
  private readonly attempts = new Map<string, number>();

  constructor(
    @InjectRepository(OtpCodeEntity)
    private readonly otps: Repository<OtpCodeEntity>,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
  }

  async createChallenge(
    user: UserEntity,
    purpose: EOtpPurpose,
  ): Promise<IOtpChallenge> {
    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + this.auth.otpTtlMs);
    const row = this.otps.create({
      userId: user.id,
      code,
      purpose,
      deviceId: null,
      expiresAt,
      isUsed: false,
    });
    await this.otps.save(row);
    await this.mail.sendOtp(user.email, code);
    this.attempts.delete(row.id);

    return {
      challengeId: row.id,
      purpose,
      expiresAt: expiresAt.toISOString(),
      message: "If an account exists for that email, an OTP was sent.",
    };
  }

  async verifyChallenge(input: {
    challengeId: string;
    code: string;
    expectedPurpose: EOtpPurpose;
  }): Promise<{ user: UserEntity }> {
    const row = await this.otps.findOne({
      where: { id: input.challengeId },
      relations: ["user"],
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
      row.isUsed = true;
      await this.otps.save(row);
      throw new BadRequestException("Too many attempts");
    }

    if (row.code !== input.code.trim()) {
      throw new BadRequestException("Invalid or expired code");
    }

    row.isUsed = true;
    await this.otps.save(row);
    this.attempts.delete(row.id);

    if (!row.user.isActive) {
      throw new BadRequestException("Account inactive");
    }
    return { user: row.user };
  }
}
