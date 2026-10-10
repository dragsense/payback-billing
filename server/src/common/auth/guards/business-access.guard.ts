import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { EPortalAccessReason, EUserLevels } from "@payback-billing/contracts";
import { BusinessSubscriptionsService } from "../../../modules/business-subscriptions";
import {
  IS_PUBLIC_KEY,
  SKIP_BUSINESS_ACCESS_KEY,
} from "../decorators/auth.decorators";
import type { AuthenticatedRequest } from "../types";

/**
 * Payback parity (`BusinessGuard`): everyone below the business owner —
 * ADMIN, STAFF and CLIENT — works inside a business portal, so each request
 * checks that portal is open (subdomain's business matches the user's
 * tenant, owner active, subscription grants access). Platform owner and
 * business owner (SUPER_ADMIN) always pass.
 *
 * The 403 carries `code: "BUSINESS_PORTAL_INACTIVE"` + `reason` so the SPA
 * can show its "business not active" page instead of a generic error.
 */
@Injectable()
export class BusinessAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ||
      this.reflector.getAllAndOverride<boolean>(SKIP_BUSINESS_ACCESS_KEY, targets)
    ) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user || user.level <= EUserLevels.SUPER_ADMIN) return true;

    const status = await this.businessSubscriptions.getPortalStatus(user);
    if (!status.hasAccess) {
      throw new ForbiddenException({
        statusCode: 403,
        code: "BUSINESS_PORTAL_INACTIVE",
        reason: status.reason,
        // The business itself is fine when only this person is switched off.
        message:
          status.reason === EPortalAccessReason.PORTAL_ACCESS_DISABLED
            ? "Your access to this portal has been switched off. Contact the business to have it turned back on."
            : "This business is not active. Contact your business owner to renew the subscription.",
      });
    }
    return true;
  }
}
