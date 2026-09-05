import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { AuthConfig } from "../../../config";
import { UserEntity } from "../../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { RefreshTokenEntity } from "../entities/refresh-token.entity";
import { generateRefreshToken, hashToken } from "../utils/auth-crypto";
import { toAuthUser, type AuthSession } from "../types";

const REFRESH_QUERY: EntityQueryConfig = {
  alias: "refresh",
  restrictedFields: ["token", "lastToken"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

@Injectable()
export class TokenService {
  private readonly auth: AuthConfig;
  private readonly refreshTokens: IBoundEntityService<RefreshTokenEntity>;

  constructor(
    entityService: EntityService,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
    this.refreshTokens = entityService.bind(
      RefreshTokenEntity,
      REFRESH_QUERY,
    );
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
        user: toAuthUser(user),
        message: "Authenticated",
      },
    };
  }

  async refresh(rawRefreshToken?: string): Promise<AuthSession> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Missing refresh token");
    }
    const hashed = hashToken(rawRefreshToken);
    const stored = await this.refreshTokens
      .getRepository()
      .createQueryBuilder("refresh")
      .leftJoinAndSelect("refresh.user", "user")
      .where("refresh.token = :hashed", { hashed })
      .andWhere("refresh.deletedAt IS NULL")
      .getOne();

    if (!stored?.user || !stored.user.isActive || !stored.isValid()) {
      if (stored && !stored.revoked) {
        await this.refreshTokens.update(stored.id, { revoked: true });
      }
      throw new UnauthorizedException("Invalid refresh token");
    }

    await this.refreshTokens.update(stored.id, { revoked: true });
    return this.issueSession(stored.user);
  }

  async revokeByRawToken(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const stored = await this.refreshTokens
      .getRepository()
      .createQueryBuilder("refresh")
      .where("refresh.token = :hashed", {
        hashed: hashToken(rawRefreshToken),
      })
      .andWhere("refresh.deletedAt IS NULL")
      .getOne();
    if (stored && !stored.revoked) {
      await this.refreshTokens.update(stored.id, { revoked: true });
    }
  }
}
