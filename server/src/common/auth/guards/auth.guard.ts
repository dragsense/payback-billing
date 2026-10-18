import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { EAuthMethod } from "@payback-billing/contracts";
import type { AuthConfig } from "../../../config";
import { RequestContext } from "../../context";
import { BaseUsersService, UserEntity } from "../../base";
import { ApiKeysService } from "../../api-keys/api-keys.service";
import {
  AUTH_MODES_KEY,
  IS_PUBLIC_KEY,
  MAX_USER_LEVEL_KEY,
  REQUIRED_USER_LEVELS_KEY,
} from "../decorators/auth.decorators";
import type { AuthenticatedRequest } from "../types";
import { looksLikeJwt } from "../utils/jwt-shape";
import { isSessionRevoked } from "../utils/session-revocation";
import { CacheService } from "../../cache";

type AccessPayload = {
  sub: string;
  email: string;
  level: number;
  iat?: number;
};

/**
 * Global auth guard — JWT (cookie/Bearer) **or** user API key.
 *
 * Credentials:
 * - `Authorization: Bearer <jwt>`
 * - `Authorization: Bearer tk_…` (API key prefix)
 * - `X-Api-Key: tk_…`
 * - HttpOnly access cookie (JWT)
 *
 * Routes take JWT only unless marked `@AllowApiKey()` (clients, billings);
 * `@JwtOnly()` / `@ApiKeyOnly()` / `@AuthModes(...)` override per route.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly auth: AuthConfig;

  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: BaseUsersService,
    private readonly apiKeys: ApiKeysService,
    private readonly cache: CacheService,
    config: ConfigService,
  ) {
    this.auth = config.getOrThrow<AuthConfig>("auth");
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.method === "OPTIONS") return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const allowed = (
      this.reflector.getAllAndOverride<EAuthMethod[]>(AUTH_MODES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [EAuthMethod.JWT]
    ).filter((mode) => mode !== EAuthMethod.API_KEY || this.auth.apiKeyEnabled);

    const credential = this.extractCredential(request);
    if (!credential) throw new UnauthorizedException("Unauthorized");

    if (credential.method === EAuthMethod.JWT) {
      if (!allowed.includes(EAuthMethod.JWT)) {
        throw new UnauthorizedException("JWT authentication required");
      }
      await this.authenticateJwt(request, credential.token);
      this.assertLevel(context, request.user!);
      return true;
    }

    if (!allowed.includes(EAuthMethod.API_KEY)) {
      throw new UnauthorizedException("API key authentication is not allowed here");
    }
    await this.authenticateApiKey(request, credential.token);
    this.assertLevel(context, request.user!);
    return true;
  }


  private extractCredential(
    request: AuthenticatedRequest,
  ): { method: EAuthMethod; token: string } | null {
    const headerKey = request.headers["x-api-key"]?.trim();
    if (headerKey) {
      return { method: EAuthMethod.API_KEY, token: headerKey };
    }

    const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
    if (scheme === "Bearer" && token) {
      if (looksLikeJwt(token)) {
        return { method: EAuthMethod.JWT, token };
      }
      const prefix = this.auth.apiKeyPrefix;
      const normalized = prefix.endsWith("_") ? prefix : `${prefix}_`;
      if (this.auth.apiKeyEnabled && token.startsWith(normalized)) {
        return { method: EAuthMethod.API_KEY, token };
      }
      if (this.auth.apiKeyEnabled) {
        return { method: EAuthMethod.API_KEY, token };
      }
      return { method: EAuthMethod.JWT, token };
    }

    const cookieToken = this.readAccessCookie(request);
    if (cookieToken && looksLikeJwt(cookieToken)) {
      return { method: EAuthMethod.JWT, token: cookieToken };
    }

    return null;
  }

  private async authenticateJwt(
    request: AuthenticatedRequest,
    token: string,
  ): Promise<void> {
    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token);
      const user = await this.users.findByIdForAuth(payload.sub);
      if (!user || !user.isActive) {
        throw new UnauthorizedException("Unauthorized");
      }
      // Issued before "sign out of all devices".
      if (await isSessionRevoked(this.cache, user.id, payload.iat)) {
        throw new UnauthorizedException("Unauthorized");
      }
      this.attachUser(request, user, EAuthMethod.JWT);
    } catch {
      throw new UnauthorizedException("Unauthorized");
    }
  }

  private async authenticateApiKey(
    request: AuthenticatedRequest,
    raw: string,
  ): Promise<void> {
    const resolved = await this.apiKeys.resolveRawKey(raw);
    if (!resolved) throw new UnauthorizedException("Unauthorized");

    const user =
      resolved.entity.user ??
      (await this.users.findByIdForAuth(resolved.userId));
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Unauthorized");
    }

    this.attachUser(request, user, EAuthMethod.API_KEY, {
      apiKeyId: resolved.entity.id,
      apiKeyScopes: resolved.scopes,
    });
    // A key works for its own business whatever host it is sent to: the
    // request runs as that business, and the portal check reads it from here.
    RequestContext.set("tenantId", resolved.tenantId);
    RequestContext.set("businessId", resolved.businessId);
    RequestContext.set("apiKeyBusinessId", resolved.businessId);
  }

  private assertLevel(context: ExecutionContext, user: UserEntity): void {
    const targets = [context.getHandler(), context.getClass()];
    const requiredLevels = this.reflector.getAllAndOverride<number[]>(
      REQUIRED_USER_LEVELS_KEY,
      targets,
    );
    if (requiredLevels?.length && !requiredLevels.includes(user.level)) {
      throw new ForbiddenException("Insufficient account level");
    }

    const maxUserLevel = this.reflector.getAllAndOverride<number>(
      MAX_USER_LEVEL_KEY,
      targets,
    );
    if (maxUserLevel !== undefined && user.level > maxUserLevel) {
      throw new ForbiddenException("Insufficient account level");
    }
  }

  private attachUser(
    request: AuthenticatedRequest,
    user: UserEntity,
    method: EAuthMethod,
    extra?: { apiKeyId?: string; apiKeyScopes?: string[] | null },
  ) {
    request.user = user;
    request.authMethod = method;
    request.apiKeyId = extra?.apiKeyId;
    request.apiKeyScopes = extra?.apiKeyScopes ?? null;
    RequestContext.set("userId", user.id);
    RequestContext.set("userLevel", user.level);
    if (user.tenantId) {
      RequestContext.set("tenantId", user.tenantId);
    }
  }

  private readAccessCookie(request: AuthenticatedRequest): string | undefined {
    const name = this.auth.accessCookieName;
    const parsed = request.cookies?.[name];
    if (typeof parsed === "string" && parsed) return parsed;

    const signed = (
      request as AuthenticatedRequest & {
        signedCookies?: Record<string, unknown>;
      }
    ).signedCookies?.[name];
    if (typeof signed === "string" && signed) return signed;
    return undefined;
  }
}

/** @deprecated Use AuthGuard — kept as alias for existing imports. */
export { AuthGuard as JwtAuthGuard };
