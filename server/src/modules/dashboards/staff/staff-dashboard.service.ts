import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
  type IStaffDashboardStats,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { buildEntityQuery } from "../../../common/query";
import { BILLING_QUERY } from "../../billings/billings.service";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { CLIENT_SUBSCRIPTION_QUERY } from "../../client-subscriptions/client-subscriptions.service";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { CLIENT_QUERY } from "../../clients/clients.service";
import { ClientEntity } from "../../clients/entities";
import { PRODUCT_QUERY } from "../../products/products.service";
import { ProductEntity } from "../../products/entities";

@Injectable()
export class StaffDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  async getStats(): Promise<IStaffDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    const userId = RequestContext.get("userId");
    if (!tenantId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const [
      totalClients,
      activeClientSubscriptions,
      pendingBillings,
      lowStockProducts,
      upcomingRenewalsRaw,
      collectedRow,
    ] = await Promise.all([
      buildEntityQuery(
        this.entityService.getRepository(ClientEntity),
        CLIENT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.getCount()),
      buildEntityQuery(
        this.entityService.getRepository(ClientSubscriptionEntity),
        CLIENT_SUBSCRIPTION_QUERY,
        { page: 1, limit: 1, status: ESubscriptionAssignmentStatus.ACTIVE },
        { access: [] },
      ).then((qb) => qb.getCount()),
      buildEntityQuery(
        this.entityService.getRepository(BillingEntity),
        BILLING_QUERY,
        { page: 1, limit: 1, status: EBillingStatus.PENDING },
        { access: [] },
      ).then((qb) => qb.getCount()),
      buildEntityQuery(
        this.entityService.getRepository(ProductEntity),
        PRODUCT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) =>
        qb
          .andWhere("product.reorderLevel IS NOT NULL")
          .andWhere("product.quantityOnHand <= product.reorderLevel")
          .getCount(),
      ),
      buildEntityQuery(
        this.entityService.getRepository(ClientSubscriptionEntity),
        CLIENT_SUBSCRIPTION_QUERY,
        {
          page: 1,
          limit: 5,
          status: ESubscriptionAssignmentStatus.ACTIVE,
          _relations: ["client", "client.user", "clientSubscription"],
        },
        { access: [] },
      ).then((qb) =>
        qb.orderBy("clientSubscription.accessUntil", "ASC").take(5).getMany(),
      ),
      userId
        ? buildEntityQuery(
            this.entityService.getRepository(BillingEntity),
            BILLING_QUERY,
            { page: 1, limit: 1, collectedByUserId: userId },
            { access: [] },
          ).then((qb) =>
            qb
              .select("COALESCE(SUM(billing.paidAmount), 0)", "total")
              .getRawOne<{ total: string }>(),
          )
        : Promise.resolve(undefined),
    ]);

    return {
      totalClients,
      activeClientSubscriptions,
      pendingBillings,
      lowStockProducts,
      collectedAmount: Number(collectedRow?.total ?? 0),
      upcomingRenewals: upcomingRenewalsRaw.map((row) => ({
        id: row.id,
        clientName: row.client?.user?.fullName ?? "—",
        planTitle: row.clientSubscription?.title ?? "—",
        accessUntil: row.accessUntil ? row.accessUntil.toISOString() : null,
      })),
    };
  }
}
