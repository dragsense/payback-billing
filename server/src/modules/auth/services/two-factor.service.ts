import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EOtpPurpose,
  ETwoFactorMethod,
  type IOtpChallenge,
  type ITotpSetupResponse,
  type ITwoFactorChallenge,
  type ITwoFactorStatus,
  type ITwoFactorUpdateResponse,
  type TConfirmEmailOtpData,
  type TTwoFactorLoginMethod,
  type TVerifyTwoFactorData,
} from "@payback-billing/contracts";
import { Secret, TOTP } from "otpauth";
import * as QRCode from "qrcode";
import { IsNull, type Repository } from "typeorm";
import type { AuthConfig } from "../../../config";
import { BaseUsersService, UserEntity } from "../../../common/base";
import { EntityService } from "../../../common/database";
import { UserTwoFactorEntity } from "../entities/user-two-factor.entity";
import {
  generateRecoveryCodes,
  hashToken,
  maskEmail,
  normalizeRecoveryCode,
  openSecret,
  sealSecret,
} from "../utils/auth-crypto";
import { OtpService } from "./otp.service";
import { TrustedDeviceService } from "./trusted-device.service";

const TOTP_PERIOD = 30;
const TOTP_DIGITS = 6;
/** One step either side — clocks on phones drift. */
const TOTP_WINDOW = 1;
const RECOVERY_CODE_COUNT = 10;
/** Wrong second-step codes in a row before the account waits. */
const MAX_FAILED = 10;
const LOCK_MS = 15 * 60_000;

/** Every column, including the `select: false` secrets. */
const ALL_COLUMNS: (keyof UserTwoFactorEntity)[] = [
  "id",
  "tenantId",
  "userId",
  "emailOtpEnabled",
  "emailOtpEnabledAt",
  "totpEnabled",
  "totpEnabledAt",
  "totpSecret",
  "totpPendingSecret",
  "totpLastStep",
  "preferredMethod",
  "recoveryCodes",
  "recoveryCodesGeneratedAt",
  "failedAttempts",
  "lockedUntil",
];

/**
 * Two-step sign-in: email codes and authenticator apps (RFC 6238), each
 * switched on and off on its own, plus one-time backup codes.
 *
 * Settings belong to a person, not a tenant: a business's ADMIN signs in
 * under the business's tenant but shares its owner's credentials, so both
 * resolve to the owner's row (`identityId`). Every query names that user
 * explicitly rather than leaning on tenant scope.
 */
@Injectable()
export class TwoFactorService {
  private readonly auth: AuthConfig;

  constructor(
    private readonly entityService: EntityService,
    private readonly otp: OtpService,
    private readonly users: BaseUsersService,
    private readonly trustedDevices: TrustedDeviceService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    if (this.auth.twoFactorEncryptionKey.length < 32) {
      throw new Error("TWO_FACTOR_ENCRYPTION_KEY must be at least 32 characters");
    }
  }

  // ─── Sign-in ──────────────────────────────────────────────────────────

  /**
   * After the password: the second step `user` still owes, or null when they
   * have none on. An email-only user gets their code right away.
   */
  async startLogin(user: UserEntity): Promise<ITwoFactorChallenge | null> {
    const row = await this.ensure(await this.identityId(user.id));
    const methods = enabledMethods(row);
    if (!methods.length) return null;
    const preferred = preferredOf(row);
    const challenge = await this.otp.createChallenge(
      user,
      EOtpPurpose.TWO_FACTOR,
      { send: preferred === ETwoFactorMethod.EMAIL },
    );
    return toChallenge(
      challenge,
      methods,
      preferred,
      user.email,
      await this.trustedDevices.rememberDays(user.id),
    );
  }

  /**
   * After an email-code sign-in: the inbox is proven, so a user with the app
   * on still owes it (or a backup code) — email can't stand in for it.
   */
  async startLoginAfterEmail(
    user: UserEntity,
  ): Promise<ITwoFactorChallenge | null> {
    const row = await this.find(await this.identityId(user.id));
    if (!row?.totpEnabled) return null;
    const challenge = await this.otp.createChallenge(
      user,
      EOtpPurpose.TWO_FACTOR_APP,
      { send: false },
    );
    return toChallenge(
      challenge,
      [ETwoFactorMethod.TOTP],
      ETwoFactorMethod.TOTP,
      null,
      await this.trustedDevices.rememberDays(user.id),
    );
  }

  /** Email the code for an open sign-in challenge (first send or resend). */
  async sendLoginEmail(challengeId: string): Promise<IOtpChallenge> {
    // Refused unless email is one of the challenge user's methods.
    const row = await this.otp.sendInPlace(
      challengeId,
      EOtpPurpose.TWO_FACTOR,
      async (user) =>
        (await this.ensure(await this.identityId(user.id))).emailOtpEnabled,
    );
    return {
      challengeId: row.id,
      purpose: EOtpPurpose.TWO_FACTOR,
      expiresAt: row.expiresAt.toISOString(),
      message: "A code was sent to your email.",
    };
  }

  /** Finish a sign-in: the user to issue a session for. */
  async verifyLogin(input: TVerifyTwoFactorData): Promise<UserEntity> {
    for (const purpose of [EOtpPurpose.TWO_FACTOR, EOtpPurpose.TWO_FACTOR_APP]) {
      try {
        const { user } = await this.otp.verifyChallenge({
          challengeId: input.challengeId,
          expectedPurpose: purpose,
          check: async (challenge) => {
            const allowEmail = purpose === EOtpPurpose.TWO_FACTOR;
            return this.checkSecondFactor(challenge.user, input, (code) =>
              allowEmail ? this.otp.codeMatches(challenge, code) : false,
            );
          },
        });
        return user;
      } catch (error) {
        // Only a wrong-purpose miss moves on to the other kind of challenge.
        if (
          !(error instanceof BadRequestException) ||
          error.message !== "Invalid challenge purpose"
        ) {
          throw error;
        }
      }
    }
    throw new BadRequestException("Invalid or expired code");
  }

  /**
   * One second-step attempt, with the per-person lockout around it: each
   * challenge allows a few tries, and this caps tries across challenges so a
   * known password can't be turned into unlimited guesses.
   */
  private async checkSecondFactor(
    user: UserEntity,
    input: Pick<TVerifyTwoFactorData, "method" | "code">,
    emailMatches: (code: string) => boolean,
  ): Promise<boolean> {
    const identity = await this.identityId(user.id);
    const row = await this.ensure(identity);
    if (!enabledMethods(row).length) return false;
    if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
      throw new BadRequestException(
        "Too many wrong codes. Try again in a few minutes.",
      );
    }

    let ok = false;
    switch (input.method) {
      case ETwoFactorMethod.EMAIL:
        ok = row.emailOtpEnabled && emailMatches(input.code);
        break;
      case ETwoFactorMethod.TOTP:
        ok = row.totpEnabled && (await this.useTotpCode(row, input.code));
        break;
      case ETwoFactorMethod.RECOVERY_CODE:
        ok = await this.useRecoveryCode(identity, input.code);
        break;
    }

    if (ok) {
      await this.repo.update(
        { userId: identity },
        { failedAttempts: 0, lockedUntil: null },
      );
      return true;
    }
    const failed = row.failedAttempts + 1;
    await this.repo.update(
      { userId: identity },
      failed >= MAX_FAILED
        ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
        : { failedAttempts: failed },
    );
    return false;
  }

  // ─── Own settings ─────────────────────────────────────────────────────

  async status(userId: string): Promise<ITwoFactorStatus> {
    return toStatus(await this.find(await this.identityId(userId)));
  }

  /** A fresh secret to scan; TOTP stays off until `confirmTotp`. */
  async setupTotp(
    user: UserEntity,
    currentPassword: string,
  ): Promise<ITotpSetupResponse> {
    await this.assertPassword(user.id, currentPassword);
    const identity = await this.identityId(user.id);
    const row = await this.ensure(identity);
    if (row.totpEnabled) {
      throw new BadRequestException(
        "Authenticator app is already on. Turn it off first to set up a new one.",
      );
    }
    const secret = new Secret({ size: 20 });
    await this.repo.update(
      { userId: identity },
      { totpPendingSecret: this.seal(secret.base32) },
    );
    const otpauthUri = this.totp(secret, user.email).toString();
    return {
      otpauthUri,
      qrCodeDataUrl: await QRCode.toDataURL(otpauthUri, { margin: 1, width: 240 }),
      secret: secret.base32,
    };
  }

  /** The app's first code proves it holds the secret — then TOTP is on. */
  async confirmTotp(
    user: UserEntity,
    code: string,
  ): Promise<ITwoFactorUpdateResponse> {
    const identity = await this.identityId(user.id);
    const row = await this.find(identity);
    if (!row?.totpPendingSecret) {
      throw new BadRequestException("Start the authenticator setup again");
    }
    const base32 = this.open(row.totpPendingSecret);
    const step = this.matchTotp(base32, code);
    if (step === null) {
      throw new BadRequestException("That code didn't match. Try the newest one.");
    }
    await this.repo.update(
      { userId: identity },
      {
        totpEnabled: true,
        totpEnabledAt: new Date(),
        totpSecret: this.seal(base32),
        totpPendingSecret: null,
        // The setup code can't be replayed at the next sign-in.
        totpLastStep: String(step),
      },
    );
    return this.afterEnable(identity, row);
  }

  /** Email a code to prove the inbox before email codes go on. */
  async setupEmailOtp(
    user: UserEntity,
    currentPassword: string,
  ): Promise<IOtpChallenge> {
    await this.assertPassword(user.id, currentPassword);
    const row = await this.ensure(await this.identityId(user.id));
    if (row.emailOtpEnabled) {
      throw new BadRequestException("Email codes are already on");
    }
    return this.otp.createChallenge(user, EOtpPurpose.TWO_FACTOR_SETUP);
  }

  async confirmEmailOtp(
    user: UserEntity,
    input: TConfirmEmailOtpData,
  ): Promise<ITwoFactorUpdateResponse> {
    const { user: owner } = await this.otp.verifyChallenge({
      challengeId: input.challengeId,
      code: input.code,
      expectedPurpose: EOtpPurpose.TWO_FACTOR_SETUP,
    });
    if (owner.id !== user.id) {
      throw new BadRequestException("Invalid or expired code");
    }
    const identity = await this.identityId(user.id);
    const before = await this.ensure(identity);
    await this.repo.update(
      { userId: identity },
      { emailOtpEnabled: true, emailOtpEnabledAt: new Date() },
    );
    // The inbox answered, so the address is verified.
    await this.entityService
      .getRepository(UserEntity)
      .update({ id: user.id }, { isVerified: true });
    return this.afterEnable(identity, before);
  }

  async disable(
    user: UserEntity,
    method: TTwoFactorLoginMethod,
    currentPassword: string,
  ): Promise<ITwoFactorStatus> {
    await this.assertPassword(user.id, currentPassword);
    return this.turnOff(await this.identityId(user.id), method);
  }

  async setPreferred(
    userId: string,
    method: TTwoFactorLoginMethod,
  ): Promise<ITwoFactorStatus> {
    const identity = await this.identityId(userId);
    const row = await this.find(identity);
    if (!enabledMethods(row).includes(method)) {
      throw new BadRequestException("Turn that method on first");
    }
    await this.repo.update({ userId: identity }, { preferredMethod: method });
    return this.status(userId);
  }

  /** New backup codes; the old ones stop working. Shown once. */
  async regenerateRecoveryCodes(
    user: UserEntity,
    currentPassword: string,
  ): Promise<ITwoFactorUpdateResponse> {
    await this.assertPassword(user.id, currentPassword);
    const identity = await this.identityId(user.id);
    const row = await this.ensure(identity);
    if (!enabledMethods(row).length) {
      throw new BadRequestException("Turn on a two-step method first");
    }
    const recoveryCodes = await this.issueRecoveryCodes(identity);
    return { status: await this.status(identity), recoveryCodes };
  }

  // ─── Operators ────────────────────────────────────────────────────────

  /**
   * An operator switching someone else's method, confirmed with the
   * operator's own password. Email can be turned on for them (the operator
   * vouches for the address); the app only off — it lives on their phone.
   * Who may reach whom is the caller's check.
   */
  async setByOperator(
    actor: UserEntity,
    targetUserId: string,
    input: { method: TTwoFactorLoginMethod; enabled: boolean; currentPassword: string },
  ): Promise<ITwoFactorStatus> {
    await this.assertPassword(actor.id, input.currentPassword);
    const identity = await this.identityId(targetUserId);
    if (!input.enabled) return this.turnOff(identity, input.method);
    if (input.method === ETwoFactorMethod.TOTP) {
      throw new BadRequestException(
        "An authenticator app can only be set up by the account's owner",
      );
    }
    await this.ensure(identity);
    await this.repo.update(
      { userId: identity, emailOtpEnabled: false },
      { emailOtpEnabled: true, emailOtpEnabledAt: new Date() },
    );
    return this.status(identity);
  }

  // ─── Internals ────────────────────────────────────────────────────────

  /** A business's paired ADMIN answers to its owner's settings. */
  async identityId(userId: string): Promise<string> {
    const row = await this.entityService
      .getRepository(UserEntity)
      .createQueryBuilder("user")
      .select(["user.id"])
      .addSelect("user.refUserId")
      .where("user.id = :id", { id: userId })
      .getOne();
    return row?.refUserId ?? userId;
  }

  private get repo(): Repository<UserTwoFactorEntity> {
    return this.entityService.getRepository(UserTwoFactorEntity);
  }

  private find(userId: string): Promise<UserTwoFactorEntity | null> {
    return this.repo.findOne({
      where: { userId, deletedAt: IsNull() },
      select: ALL_COLUMNS,
    });
  }

  /** The row, created empty on first use — in the person's own tenant. */
  private async ensure(userId: string): Promise<UserTwoFactorEntity> {
    const existing = await this.find(userId);
    if (existing) return existing;
    const user = await this.entityService
      .getRepository(UserEntity)
      .findOne({ where: { id: userId }, select: { id: true, tenantId: true } });
    if (!user) throw new BadRequestException("User not found");
    await this.repo
      .createQueryBuilder()
      .insert()
      .into(UserTwoFactorEntity)
      .values({ userId, tenantId: user.tenantId })
      .orIgnore()
      .execute();
    const created = await this.find(userId);
    if (!created) throw new BadRequestException("User not found");
    return created;
  }

  /** First method on → backup codes; returns them only when newly made. */
  private async afterEnable(
    identity: string,
    before: UserTwoFactorEntity,
  ): Promise<ITwoFactorUpdateResponse> {
    const hadCodes =
      enabledMethods(before).length > 0 && before.recoveryCodes.length > 0;
    const recoveryCodes = hadCodes
      ? null
      : await this.issueRecoveryCodes(identity);
    return { status: await this.status(identity), recoveryCodes };
  }

  private async turnOff(
    identity: string,
    method: TTwoFactorLoginMethod,
  ): Promise<ITwoFactorStatus> {
    const row = await this.ensure(identity);
    const patch: Partial<UserTwoFactorEntity> =
      method === ETwoFactorMethod.TOTP
        ? {
            totpEnabled: false,
            totpEnabledAt: null,
            totpSecret: null,
            totpPendingSecret: null,
            totpLastStep: null,
          }
        : { emailOtpEnabled: false, emailOtpEnabledAt: null };
    const left = enabledMethods({ ...row, ...patch });
    if (!left.length) {
      // Nothing left to back up — old codes must not wake up with a new method.
      patch.recoveryCodes = [];
      patch.recoveryCodesGeneratedAt = null;
      patch.preferredMethod = null;
      patch.failedAttempts = 0;
      patch.lockedUntil = null;
    } else if (row.preferredMethod === method) {
      patch.preferredMethod = left[0];
    }
    await this.repo.update({ userId: identity }, patch);
    return this.status(identity);
  }

  private async issueRecoveryCodes(identity: string): Promise<string[]> {
    const codes = generateRecoveryCodes(RECOVERY_CODE_COUNT);
    await this.repo.update(
      { userId: identity },
      {
        recoveryCodes: codes.map((code) => hashToken(code)),
        recoveryCodesGeneratedAt: new Date(),
      },
    );
    return codes;
  }

  /** Removes the code as it matches — a single guarded update, so it's used once. */
  private async useRecoveryCode(identity: string, raw: string): Promise<boolean> {
    const hash = hashToken(normalizeRecoveryCode(raw));
    const result = await this.repo
      .createQueryBuilder()
      .update(UserTwoFactorEntity)
      .set({ recoveryCodes: () => `array_remove("recoveryCodes", :hash)` })
      .where(`"userId" = :identity AND :hash = ANY("recoveryCodes")`, {
        identity,
        hash,
      })
      .execute();
    return !!result.affected;
  }

  /**
   * A code is good once: the step it matched must be newer than the last one
   * accepted, and recording it is a guarded update — two racing requests
   * with the same code can't both pass.
   */
  private async useTotpCode(
    row: UserTwoFactorEntity,
    code: string,
  ): Promise<boolean> {
    if (!row.totpSecret) return false;
    const step = this.matchTotp(this.open(row.totpSecret), code);
    if (step === null) return false;
    const result = await this.repo
      .createQueryBuilder()
      .update(UserTwoFactorEntity)
      .set({ totpLastStep: String(step) })
      .where(
        `"userId" = :userId AND ("totpLastStep" IS NULL OR "totpLastStep" < :step)`,
        { userId: row.userId, step },
      )
      .execute();
    return !!result.affected;
  }

  /** The time step `code` belongs to, or null when it matches none in the window. */
  private matchTotp(base32: string, code: string): number | null {
    const token = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(token)) return null;
    const delta = this.totp(Secret.fromBase32(base32), "").validate({
      token,
      window: TOTP_WINDOW,
    });
    if (delta === null) return null;
    return Math.floor(Date.now() / 1000 / TOTP_PERIOD) + delta;
  }

  private totp(secret: Secret, label: string): TOTP {
    return new TOTP({
      issuer: this.auth.twoFactorIssuer,
      label,
      algorithm: "SHA1",
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD,
      secret,
    });
  }

  private seal(base32: string): string {
    return sealSecret(base32, this.auth.twoFactorEncryptionKey);
  }

  private open(sealed: string): string {
    return openSecret(sealed, this.auth.twoFactorEncryptionKey);
  }

  /** Fresh proof it's really them before a security change. */
  private async assertPassword(userId: string, password: string): Promise<void> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user || !(await user.comparePassword(password))) {
      throw new ForbiddenException("Current password is incorrect");
    }
  }
}

/** No row yet = the defaults: email codes on, no app. */
function enabledMethods(
  row: Pick<UserTwoFactorEntity, "emailOtpEnabled" | "totpEnabled"> | null,
): TTwoFactorLoginMethod[] {
  if (!row) return [ETwoFactorMethod.EMAIL];
  const methods: TTwoFactorLoginMethod[] = [];
  if (row.totpEnabled) methods.push(ETwoFactorMethod.TOTP);
  if (row.emailOtpEnabled) methods.push(ETwoFactorMethod.EMAIL);
  return methods;
}

/** The stored choice while it's still on; otherwise the app, then email. */
function preferredOf(row: UserTwoFactorEntity | null): TTwoFactorLoginMethod | null {
  const methods = enabledMethods(row);
  const stored = row?.preferredMethod as TTwoFactorLoginMethod | null;
  return stored && methods.includes(stored) ? stored : (methods[0] ?? null);
}

function toStatus(row: UserTwoFactorEntity | null): ITwoFactorStatus {
  const on = enabledMethods(row).length > 0;
  return {
    emailOtpEnabled: row ? row.emailOtpEnabled : true,
    totpEnabled: !!row?.totpEnabled,
    preferredMethod: preferredOf(row),
    emailOtpEnabledAt: row?.emailOtpEnabledAt?.toISOString() ?? null,
    totpEnabledAt: row?.totpEnabledAt?.toISOString() ?? null,
    recoveryCodesRemaining: on ? (row?.recoveryCodes.length ?? 0) : 0,
  };
}

function toChallenge(
  challenge: IOtpChallenge,
  methods: TTwoFactorLoginMethod[],
  preferredMethod: TTwoFactorLoginMethod | null,
  email: string | null,
  rememberDeviceDays: number,
): ITwoFactorChallenge {
  return {
    twoFactorRequired: true,
    challengeId: challenge.challengeId,
    methods,
    preferredMethod,
    expiresAt: challenge.expiresAt,
    emailHint:
      email && methods.includes(ETwoFactorMethod.EMAIL) ? maskEmail(email) : null,
    rememberDeviceDays,
  };
}
