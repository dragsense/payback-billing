import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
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
import { generateOtpCode, hashToken, hashesEqual } from "../utils/auth-crypto";

const OTP_QUERY: EntityQueryConfig = {
  alias: "otp",
  restrictedFields: ["code"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

/** Minimum gap between a code being sent and resent. */
const RESEND_COOLDOWN_MS = 30_000;
/** Emails one challenge may send, first one included. */
const MAX_SENDS = 5;

/** Challenges that resend in place — their id is held by the login screen. */
const IN_PLACE_PURPOSES: string[] = [
  EOtpPurpose.TWO_FACTOR,
  EOtpPurpose.TWO_FACTOR_APP,
];

@Injectable()
export class OtpService {
  private readonly auth: AuthConfig;
  private readonly otps: IBoundEntityService<OtpCodeEntity>;

  constructor(
    entityService: EntityService,
    private readonly authMail: AuthMailService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    this.otps = entityService.bind(OtpCodeEntity, OTP_QUERY);
  }

  /**
   * Open a challenge for `user`. With `send: false` no code is mailed yet —
   * a two-factor challenge passed with the app needs none.
   */
  async createChallenge(
    user: UserEntity,
    purpose: EOtpPurpose,
    opts: { send?: boolean; priorSends?: number } = {},
  ): Promise<IOtpChallenge> {
    const send = opts.send ?? true;
    const code = send ? generateOtpCode() : null;
    const expiresAt = new Date(Date.now() + this.auth.otpTtlMs);
    // Older open codes of the same kind stop working once a new one is out.
    await this.otps
      .getRepository()
      .update({ userId: user.id, purpose, isUsed: false }, { isUsed: true });
    const row = await this.otps.create({
      userId: user.id,
      code: code ? hashToken(code) : null,
      purpose,
      deviceId: null,
      expiresAt,
      isUsed: false,
      attempts: 0,
      sendCount: (opts.priorSends ?? 0) + (code ? 1 : 0),
      lastSentAt: code ? new Date() : null,
    });
    if (code) void this.authMail.sendOtp(user, purpose, code);

    return {
      challengeId: row.id,
      purpose,
      expiresAt: expiresAt.toISOString(),
      message: "If an account exists for that email, an OTP was sent.",
    };
  }

  /**
   * What a challenge for an email with no account looks like: the same shape
   * and message, a random id no code will ever match. Answering differently
   * would tell anyone which emails have accounts.
   */
  decoyChallenge(purpose: EOtpPurpose): IOtpChallenge {
    return {
      challengeId: randomUUID(),
      purpose,
      expiresAt: new Date(Date.now() + this.auth.otpTtlMs).toISOString(),
      message: "If an account exists for that email, an OTP was sent.",
    };
  }

  /**
   * Send a fresh code for an open challenge — the old challenge is closed and
   * a new one (new id, new expiry) replaces it. Throttled per challenge.
   */
  async resendChallenge(challengeId: string): Promise<IOtpChallenge> {
    const row = await this.loadOpen(challengeId);
    // A decoy (see `decoyChallenge`) resends like a real one.
    if (!row && !(await this.otps.get(challengeId, { access: [] }))) {
      return this.decoyChallenge(EOtpPurpose.EMAIL_LOGIN);
    }
    if (!row || IN_PLACE_PURPOSES.includes(row.purpose)) {
      throw new BadRequestException("This code can no longer be resent");
    }
    this.assertCanSend(row);
    await this.otps.update(row.id, { isUsed: true });
    // The count carries over, so swapping challenges doesn't lift the cap.
    return this.createChallenge(row.user, row.purpose as EOtpPurpose, {
      priorSends: row.sendCount,
    });
  }

  /**
   * Email a (new) code for an open two-factor challenge, keeping its id and
   * expiry — the sign-in it belongs to doesn't restart. The previous code
   * stops matching.
   */
  async sendInPlace(
    challengeId: string,
    purpose: EOtpPurpose,
    allowed: (user: UserEntity) => Promise<boolean>,
  ): Promise<OtpCodeEntity> {
    const row = await this.loadOpen(challengeId);
    if (!row || row.purpose !== purpose || !(await allowed(row.user))) {
      throw new BadRequestException("This code can no longer be sent");
    }
    this.assertCanSend(row);
    const code = generateOtpCode();
    const sent = await this.otps
      .getRepository()
      .createQueryBuilder()
      .update(OtpCodeEntity)
      .set({
        code: hashToken(code),
        sendCount: () => `"sendCount" + 1`,
        lastSentAt: () => "now()",
      })
      .where(`id = :id AND "isUsed" = false AND "sendCount" < :max`, {
        id: row.id,
        max: MAX_SENDS,
      })
      .execute();
    if (!sent.affected) {
      throw new BadRequestException("This code can no longer be sent");
    }
    void this.authMail.sendOtp(row.user, purpose, code);
    return row;
  }

  /** Whether `code` is the one last emailed for this challenge. */
  codeMatches(row: OtpCodeEntity, code: string): boolean {
    return !!row.code && hashesEqual(row.code, hashToken(code.trim()));
  }

  /**
   * Check a code against an open challenge and close it. `check` replaces the
   * emailed-code comparison — a two-factor step passed with the app or a
   * backup code. Wrong tries are counted per challenge (in the database, so
   * every instance shares the count), and closing is a guarded update, so
   * two requests racing with the same right code yield one success.
   */
  async verifyChallenge(input: {
    challengeId: string;
    expectedPurpose: EOtpPurpose;
    code?: string;
    check?: (row: OtpCodeEntity) => Promise<boolean>;
  }): Promise<{ user: UserEntity }> {
    const row = await this.loadOpen(input.challengeId);
    if (!row) {
      throw new BadRequestException("Invalid or expired code");
    }
    if (row.purpose !== input.expectedPurpose) {
      throw new BadRequestException("Invalid challenge purpose");
    }

    const counted = await this.otps
      .getRepository()
      .createQueryBuilder()
      .update(OtpCodeEntity)
      .set({ attempts: () => `"attempts" + 1` })
      .where(`id = :id AND "isUsed" = false`, { id: row.id })
      .returning(["attempts"])
      .execute();
    const tries = Number(
      (counted.raw as { attempts?: number }[] | undefined)?.[0]?.attempts ??
        Infinity,
    );
    if (tries > this.auth.otpMaxAttempts) {
      await this.otps.update(row.id, { isUsed: true });
      throw new BadRequestException("Too many attempts");
    }

    const ok = input.check
      ? await input.check(row)
      : this.codeMatches(row, input.code ?? "");
    if (!ok) {
      throw new BadRequestException("Invalid or expired code");
    }

    const consumed = await this.otps
      .getRepository()
      .update({ id: row.id, isUsed: false }, { isUsed: true });
    if (!consumed.affected) {
      throw new BadRequestException("Invalid or expired code");
    }

    if (!row.user.isActive) {
      throw new BadRequestException("Account inactive");
    }
    return { user: row.user };
  }

  /** The challenge with its user, when still open (unused, unexpired). */
  private async loadOpen(challengeId: string): Promise<OtpCodeEntity | null> {
    const row = await this.otps.get(challengeId, {
      access: [],
      _relations: ["user"],
    });
    if (!row?.user || row.isUsed || row.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    return row;
  }

  private assertCanSend(row: OtpCodeEntity): void {
    if (!row.user.isActive || row.sendCount >= MAX_SENDS) {
      throw new BadRequestException("This code can no longer be resent");
    }
    const last = (row.lastSentAt ?? row.createdAt).getTime();
    if (row.sendCount > 0 && Date.now() - last < RESEND_COOLDOWN_MS) {
      throw new BadRequestException("Please wait a moment before resending");
    }
  }
}
