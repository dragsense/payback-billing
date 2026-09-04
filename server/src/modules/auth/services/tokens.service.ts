import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { AuthConfig } from "../../../config";
import { UserEntity } from "../../../common/base";
import { RefreshTokenEntity } from "../entities/refresh-token.entity";
import { generateRefreshToken, hashToken } from "../utils/auth-crypto";
import { toAuthUser, type AuthSession } from "../types";

@Injectable()
export class TokenService {
  private readonly auth: AuthConfig;

  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokens: Repository<RefreshTokenEntity>,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
  }

  async issueSession(user: UserEntity): Promise<AuthSession> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, level: user.level },
      { expiresIn: this.auth.accessTtlSeconds },
    );
    const rawRefresh = generateRefreshToken();
    const row = this.refreshTokens.create({
      userId: user.id,
      token: hashToken(rawRefresh),
      lastToken: null,
      expiresAt: new Date(Date.now() + this.auth.refreshTtlSeconds * 1000),
      revoked: false,
    });
    await this.refreshTokens.save(row);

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
    const stored = await this.refreshTokens.findOne({
      where: { token: hashed },
      relations: ["user"],
    });
    if (!stored?.user || !stored.user.isActive || !stored.isValid()) {
      if (stored && !stored.revoked) {
        stored.revoked = true;
        await this.refreshTokens.save(stored);
      }
      throw new UnauthorizedException("Invalid refresh token");
    }

    stored.revoked = true;
    await this.refreshTokens.save(stored);
    return this.issueSession(stored.user);
  }

  async revokeByRawToken(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const stored = await this.refreshTokens.findOne({
      where: { token: hashToken(rawRefreshToken) },
    });
    if (stored && !stored.revoked) {
      stored.revoked = true;
      await this.refreshTokens.save(stored);
    }
  }
}
