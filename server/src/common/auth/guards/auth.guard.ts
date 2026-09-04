import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { AuthConfig } from "../../../config";
import { RequestContext } from "../../context";
import { BaseUsersService } from "../../base";
import { IS_PUBLIC_KEY } from "../decorators/auth.decorators";
import type { AuthenticatedRequest } from "../types";
import { looksLikeJwt } from "../utils/jwt-shape";

type AccessPayload = {
  sub: string;
  email: string;
  level: number;
};

/**
 * Global auth guard — JWT from HttpOnly access cookie or `Authorization: Bearer`
 * (moon-tailors session + optional Bearer for non-browser clients).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly auth: AuthConfig;

  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: BaseUsersService,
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

    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException("Unauthorized");

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token);
    } catch {
      throw new UnauthorizedException("Unauthorized");
    }

    const user = await this.users.findByIdForAuth(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Unauthorized");
    }
    request.user = user;
    RequestContext.set("userId", user.id);
    RequestContext.set("userLevel", user.level);
    if (user.tenantId) {
      RequestContext.set("tenantId", user.tenantId);
    }
    return true;
  }

  private extractToken(request: AuthenticatedRequest): string | null {
    const [scheme, bearer] = request.headers.authorization?.split(" ") ?? [];
    if (scheme === "Bearer" && bearer && looksLikeJwt(bearer)) {
      return bearer;
    }

    const cookieToken = this.readAccessCookie(request);
    if (cookieToken && looksLikeJwt(cookieToken)) {
      return cookieToken;
    }

    return null;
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
