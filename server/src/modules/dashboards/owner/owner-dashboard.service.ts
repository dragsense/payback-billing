import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IOwnerDashboardBusiness,
  type IOwnerDashboardStats,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import {
  BUSINESS_QUERY,
  BusinessEntity,
} from "../../../common/base/business";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { buildEntityQuery } from "../../../common/query";

@Injectable()
export class OwnerDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  async getStats(): Promise<IOwnerDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    if (!tenantId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const qb = await buildEntityQuery(
      this.entityService.getRepository(BusinessEntity),
      BUSINESS_QUERY,
      { page: 1, limit: 1 },
      { access: [] },
    );
    const row = await qb.getOne();

    const business: IOwnerDashboardBusiness | null = row
      ? {
          id: row.id,
          name: row.name,
          subdomain: row.subdomain,
          tenantId: row.tenantId ?? tenantId,
          createdAt: row.createdAt.toISOString(),
        }
      : null;

    return { business };
  }
}
