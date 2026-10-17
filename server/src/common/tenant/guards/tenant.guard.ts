import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RequestContext } from "../../context";
import { BaseBusinessService } from "../../base/business";
import { SKIP_TENANT_KEY } from "../decorators/skip-tenant.decorator";

type TenantRequest = {
  domain?: string;
  tenantId?: string;
  businessId?: string;
};

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly businesses: BaseBusinessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const skip = this.reflector.getAllAndOverride<boolean>(
      SKIP_TENANT_KEY,
      targets,
    );
    if (skip) return true;

    const request = context.switchToHttp().getRequest<TenantRequest>();
    const domain =
      request.domain ?? RequestContext.get("domain");
    const tenantId = request.tenantId ?? RequestContext.get("tenantId");

    // Neither — the platform's own site: the platform business.
    const business =
      typeof tenantId === "string" && tenantId
        ? await this.businesses.findByTenantId(tenantId)
        : typeof domain === "string" && domain
          ? await this.businesses.findByDomain(domain)
          : await this.businesses.findPlatform();

    if (!business || !business.tenantId) {
      throw new BadRequestException(
        `Business not found for ${domain ?? tenantId}`,
      );
    }

    request.businessId = business.id;
    request.tenantId = business.tenantId;
    RequestContext.set("businessId", business.id);
    RequestContext.set("tenantId", business.tenantId);
    if (business.domain) {
      RequestContext.set("domain", business.domain);
    }

    return true;
  }
}
