import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { EUserLevels } from "@payback-billing/contracts";
import { BaseBusinessService } from "../../base";
import { BusinessSubscriptionsService } from "../../../modules/business-subscriptions";
import {
  IS_PUBLIC_KEY,
  SKIP_BUSINESS_ACCESS_KEY,
} from "../decorators/auth.decorators";
import type { AuthenticatedRequest } from "../types";

/**
 * Payback parity: only `EUserLevels.ADMIN` is gated by the business's
 * subscription access window (`accessUntil`) — business owners
 * (`SUPER_ADMIN`) and platform staff always have portal access, same as old
 * Payback's `BusinessGuard` (`user.level <= SUPER_ADMIN` bypass).
 */
@Injectable()
export class BusinessAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly businesses: BaseBusinessService,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    if (
      this.reflector.getAllAndOverride<boolean>(
        SKIP_BUSINESS_ACCESS_KEY,
        targets,
      )
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user || user.level !== EUserLevels.ADMIN) {
      return true;
    }
    if (!user.tenantId) return true;

    const business = await this.businesses.findByTenantId(user.tenantId);
    if (!business) return true;

    const access = await this.businessSubscriptions.getPortalAccess(
      business.id,
    );
    if (!access.hasAccess) {
      throw new ForbiddenException(
        "Your business subscription access has expired. Contact your business owner to renew.",
      );
    }
    return true;
  }
}
