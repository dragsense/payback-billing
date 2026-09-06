import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { IPortalBootstrap } from "@payback-billing/contracts";
import { Public } from "../../common/auth";
import { RequestContext } from "../../common/context";
import { CustomizationService } from "../customization";

/**
 * Public, unauthenticated — resolves the business already attached to the
 * request by the global `TenantGuard` (from subdomain/tenantId). Never
 * exposes billing/limits/notifications/business contact data.
 */
@ApiTags("Portal Bootstrap")
@Controller("portal-bootstrap")
export class PortalBootstrapController {
  constructor(private readonly customization: CustomizationService) {}

  @Get()
  @Public()
  get(): Promise<IPortalBootstrap> {
    const businessId = RequestContext.get("businessId") ?? null;
    return this.customization.getPortalBootstrap(businessId);
  }
}
