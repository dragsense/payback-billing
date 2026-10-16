import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  EUserLevels,
  type ESubscriptionFeatures,
} from "@payback-billing/contracts";
import { BusinessSubscriptionsService } from "../../../modules/business-subscriptions";
import { BaseBusinessService } from "../../base";
import { RequestContext } from "../../context";
import {
  IS_PUBLIC_KEY,
  REQUIRED_FEATURES_KEY,
} from "../decorators/auth.decorators";
import type { AuthenticatedRequest } from "../types";

/**
 * Payback parity (`ModuleAccessGuard`): a controller or route marked
 * `@RequireFeatures(...)` is only reachable when the business's plan includes
 * every listed feature — its active subscription's features, with the
 * business's own grants and exclusions applied.
 *
 * Only the platform owner is exempt. Everyone inside a business — ADMIN,
 * STAFF and CLIENT — is checked against the business of their tenant. A
 * business owner (SUPER_ADMIN) has no tenant and may hold several businesses,
 * so they are checked against the business the route names (`:businessId`),
 * else the first one they own.
 *
 * The 403 carries `code: "FEATURE_NOT_IN_PLAN"` and the missing `features`, so
 * the SPA can say which part of the plan is missing rather than a bare error.
 */
@Injectable()
export class FeatureAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly businesses: BaseBusinessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const required = this.reflector.getAllAndOverride<ESubscriptionFeatures[]>(
      REQUIRED_FEATURES_KEY,
      targets,
    );
    if (!required?.length) return true;

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    

    if (!user || user.level <= EUserLevels.PLATFORM_OWNER) return true;

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest & { params?: Record<string, string> }>();
    const businessId = await this.resolveBusinessId(
      user,
      request.params?.businessId,
    );
    const held = businessId
      ? await this.businessSubscriptions.getSubscriptionFeatures(businessId)
      : [];
    const missing = required.filter((feature) => !held.includes(feature));
    if (!missing.length) return true;

    throw new ForbiddenException({
      statusCode: 403,
      code: "FEATURE_NOT_IN_PLAN",
      features: missing,
      message: `Your subscription does not include: ${missing.join(", ")}. Upgrade the plan to use this feature.`,
    });
  }

  /**
   * The business the request is for: the host's, else the user's tenant's.
   * For a business owner: the business the route names when it is one of
   * theirs, else the first business they own.
   */
  private async resolveBusinessId(
    user: { id: string; level: number; tenantId?: string | null },
    routeBusinessId: string | undefined,
  ): Promise<string | null> {
    // Before the host: a business owner sits in the platform's tenant, so
    // the host's business is the platform's, not theirs.
    if (user.level === EUserLevels.SUPER_ADMIN) {
      if (routeBusinessId) {
        const named = await this.businesses.findById(routeBusinessId);
        if (named?.userId === user.id) return named.id;
      }
      return (await this.businesses.findByUserId(user.id))?.id ?? null;
    }

    const fromHost = RequestContext.get("businessId");
    if (typeof fromHost === "string" && fromHost) return fromHost;

    if (!user.tenantId) return null;
    return (await this.businesses.findByTenantId(user.tenantId))?.id ?? null;
  }
}
