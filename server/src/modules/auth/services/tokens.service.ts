import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { EUserLevels } from "@payback-billing/contracts";
import type { AuthConfig } from "../../../config";
import {
  BaseBusinessService,
  PermissionsService,
  UserEntity,
} from "../../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BusinessSubscriptionsService } from "../../business-subscriptions";
import { RefreshTokenEntity } from "../entities/refresh-token.entity";
import { generateRefreshToken, hashToken } from "../utils/auth-crypto";
import { IsNull } from "typeorm";
import { toAuthUser, type AuthSession } from "../types";
import { CacheService } from "../../../common/cache";
import { markSessionsRevoked } from "../../../common/auth";

const REFRESH_QUERY: EntityQueryConfig = {
  alias: "refresh",
  restrictedFields: ["token", "lastToken"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

const IMPERSONATION_PURPOSE = "impersonation";
/** Same 60s window as old Payback — only needs to survive the new-tab hop. */
const IMPERSONATION_TTL_SECONDS = 60;
/** A spent refresh token seen again within this is a race, not theft. */
const REUSE_GRACE_MS = 30_000;
/** `lastToken` of a refresh token spent by rotation (see `refresh`). */
const ROTATED = "rotated";

@Injectable()
export class TokenService {
  private readonly auth: AuthConfig;
  private readonly refreshTokens: IBoundEntityService<RefreshTokenEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly jwt: JwtService,
    config: ConfigService,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly businesses: BaseBusinessService,
    private readonly permissions: PermissionsService,
    private readonly cache: CacheService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    this.refreshTokens = entityService.bind(
      RefreshTokenEntity,
      REFRESH_QUERY,
    );
  }

  /**
   * The session user: the business's current plan features (empty for platform
   * owner) and every permission name the user holds — direct grants, level
   * privileges and roles — so the client can gate its UI by the same names
   * `PermissionGuard` checks.
   */
  async buildAuthUser(user: UserEntity) {
    const permissions = await this.permissions.resolveForUser(user);
    if (user.level === EUserLevels.PLATFORM_OWNER) {
      return toAuthUser(user, [], null, permissions);
    }
    // From the user, never the request host: a business owner carries no
    // tenant, so their business is the one they own; everyone inside a
    // business (admin, staff, client) is found by their tenant.
    // A business owner sits in the platform's tenant; their business is the
    // one they own.
    const isOwner = user.level === EUserLevels.SUPER_ADMIN;
    const business = isOwner
      ? await this.businesses.findByUserId(user.id)
      : user.tenantId
        ? await this.businesses.findByTenantId(user.tenantId)
        : null;
    // The owner's session stays unscoped (no businessId); it only carries
    // their own plan's features, so plan-gated UI (customization) shows.
    const businessId = isOwner ? null : (business?.id ?? null);
    const subscriptionFeatures = business
      ? await this.businessSubscriptions.getSubscriptionFeatures(business.id)
      : [];
    return toAuthUser(user, subscriptionFeatures, businessId, permissions);
  }

  /**
   * Inside a business (admin, staff, client) a session needs the business to
   * still exist and its owner to be active — the owner's login is the
   * business's switch, since its admin is out of the platform owner's reach.
   * Every way in passes here: password, OTP, impersonation and refresh.
   */
  private async assertBusinessOpen(user: UserEntity): Promise<void> {
    if (user.level <= EUserLevels.SUPER_ADMIN) return;
    const business = user.tenantId
      ? await this.businesses.findByTenantId(user.tenantId)
      : null;
    const owner = business?.userId
      ? await this.entityService
          .getRepository(UserEntity)
          .findOne({ where: { id: business.userId, deletedAt: IsNull() } })
      : null;
    if (!owner?.isActive) {
      throw new UnauthorizedException(
        "This business is not active. Contact your business owner.",
      );
    }
  }

  async issueSession(user: UserEntity): Promise<AuthSession> {
    await this.assertBusinessOpen(user);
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
    } catch (error) {
      // Say which it was — an expired link just needs opening again.
      const expired =
        error instanceof Error && error.name === "TokenExpiredError";
      throw new UnauthorizedException(
        expired
          ? "This link has expired — open the business again"
          : "Invalid impersonation token",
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

    if (stored?.revoked) {
      await this.onRevokedTokenUsed(stored);
      throw new UnauthorizedException("Invalid refresh token");
    }
    if (!stored?.user || !stored.user.isActive || !stored.isValid()) {
      if (stored && !stored.revoked) {
        await this.refreshTokens.update(stored.id, { revoked: true });
      }
      throw new UnauthorizedException("Invalid refresh token");
    }

    // Spend it atomically: of two requests racing with one token, only one
    // gets a session.
    const spent = await this.refreshTokens
      .getRepository()
      .update(
        { id: stored.id, revoked: false },
        { revoked: true, lastToken: ROTATED },
      );
    if (!spent.affected) throw new UnauthorizedException("Invalid refresh token");
    return this.issueSession(stored.user);
  }

  /**
   * A spent refresh token came back. Long after it was spent, that is a
   * copy being replayed — someone else has it — so every session of the
   * user ends. Within a few seconds it is two tabs refreshing at once.
   */
  private async onRevokedTokenUsed(stored: RefreshTokenEntity): Promise<void> {
    // Only rotation counts: a token ended by logout or a password change
    // coming back is just a stale browser.
    if (stored.lastToken !== ROTATED || !stored.userId) return;
    const revokedAgoMs = Date.now() - stored.updatedAt.getTime();
    if (revokedAgoMs > REUSE_GRACE_MS) {
      await this.revokeAllForUser(stored.userId);
    }
  }

  /** Sign a user out everywhere — every live refresh token is revoked. */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens
      .getRepository()
      .update({ userId, revoked: false }, { revoked: true });
    // Access tokens are stateless — refuse the ones already out there.
    await markSessionsRevoked(this.cache, userId, this.auth.accessTtlSeconds);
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
