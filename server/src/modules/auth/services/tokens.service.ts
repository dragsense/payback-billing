import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { EUserLevels } from "@payback-billing/contracts";
import type { AuthConfig } from "../../../config";
import { BaseBusinessService, UserEntity } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BusinessSubscriptionsService } from "../../business-subscriptions";
import { RefreshTokenEntity } from "../entities/refresh-token.entity";
import { generateRefreshToken, hashToken } from "../utils/auth-crypto";
import { toAuthUser, type AuthSession } from "../types";

const REFRESH_QUERY: EntityQueryConfig = {
  alias: "refresh",
  restrictedFields: ["token", "lastToken"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

const IMPERSONATION_PURPOSE = "impersonation";
/** Same 60s window as old Payback — only needs to survive the new-tab hop. */
const IMPERSONATION_TTL_SECONDS = 60;

@Injectable()
export class TokenService {
  private readonly auth: AuthConfig;
  private readonly refreshTokens: IBoundEntityService<RefreshTokenEntity>;

  constructor(
    entityService: EntityService,
    private readonly jwt: JwtService,
    config: ConfigService,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly businesses: BaseBusinessService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    this.refreshTokens = entityService.bind(
      RefreshTokenEntity,
      REFRESH_QUERY,
    );
  }

  /** Resolves the signed-in business's current plan features (empty for platform owner). */
  async buildAuthUser(user: UserEntity) {
    if (user.level === EUserLevels.PLATFORM_OWNER) return toAuthUser(user);
    const hostBusinessId = RequestContext.get("businessId");
    const businessId =
      typeof hostBusinessId === "string"
        ? hostBusinessId
        : user.tenantId
          ? ((await this.businesses.findByTenantId(user.tenantId))?.id ?? null)
          : null;
    const subscriptionFeatures = businessId
      ? await this.businessSubscriptions.getSubscriptionFeatures(businessId)
      : [];
    return toAuthUser(user, subscriptionFeatures, businessId);
  }

  async issueSession(user: UserEntity): Promise<AuthSession> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, level: user.level },
      { expiresIn: this.auth.accessTtlSeconds },
    );
    const rawRefresh = generateRefreshToken();
    await this.refreshTokens.create({
      userId: user.id,
      token: hashToken(rawRefresh),
      lastToken: null,
      expiresAt: new Date(Date.now() + this.auth.refreshTtlSeconds * 1000),
      revoked: false,
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      response: {
        user: await this.buildAuthUser(user),
        message: "Authenticated",
      },
    };
  }

  /**
   * Short-lived "open business" token (old Payback's impersonation token).
   * Signed with a derived secret so it can never pass AuthGuard as an
   * access token, even though it carries a user id.
   */
  signImpersonationToken(targetUserId: string): Promise<string> {
    return this.jwt.signAsync(
      { targetUserId, purpose: IMPERSONATION_PURPOSE },
      {
        secret: this.impersonationSecret(),
        expiresIn: IMPERSONATION_TTL_SECONDS,
      },
    );
  }

  /** Returns the target user id, or throws when invalid / expired. */
  async verifyImpersonationToken(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{
        targetUserId?: string;
        purpose?: string;
      }>(token, { secret: this.impersonationSecret() });
      if (
        payload.purpose !== IMPERSONATION_PURPOSE ||
        typeof payload.targetUserId !== "string"
      ) {
        throw new Error("wrong purpose");
      }
      return payload.targetUserId;
    } catch {
      throw new UnauthorizedException(
        "Invalid or expired impersonation token",
      );
    }
  }

  private impersonationSecret(): string {
    return `${this.auth.jwtSecret}:${IMPERSONATION_PURPOSE}`;
  }

  async refresh(rawRefreshToken?: string): Promise<AuthSession> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Missing refresh token");
    }
    const hashed = hashToken(rawRefreshToken);
    const stored = await this.refreshTokens.get(
      { token: hashed },
      { access: [], _relations: ["user"] },
    );

    if (!stored?.user || !stored.user.isActive || !stored.isValid()) {
      if (stored && !stored.revoked) {
        await this.refreshTokens.update(stored.id, { revoked: true });
      }
      throw new UnauthorizedException("Invalid refresh token");
    }

    await this.refreshTokens.update(stored.id, { revoked: true });
    return this.issueSession(stored.user);
  }

  /** Sign a user out everywhere — every live refresh token is revoked. */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens
      .getRepository()
      .update({ userId, revoked: false }, { revoked: true });
  }

  async revokeByRawToken(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const stored = await this.refreshTokens.get(
      { token: hashToken(rawRefreshToken) },
      { access: [] },
    );
    if (stored && !stored.revoked) {
      await this.refreshTokens.update(stored.id, { revoked: true });
    }
  }
}
