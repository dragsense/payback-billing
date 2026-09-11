import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
  type IBusinessDashboardStats,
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
import { STAFF_QUERY } from "../../staff/staff.service";
import { StaffEntity } from "../../staff/entities";

@Injectable()
export class BusinessDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  async getStats(): Promise<IBusinessDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    if (!tenantId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );

    const [
      totalClients,
      activeClientSubscriptions,
      totalStaff,
      lowStockProducts,
      pendingBillings,
      paidRevenueRow,
      recentBillingsRaw,
      upcomingRenewalsRaw,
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
        this.entityService.getRepository(StaffEntity),
        STAFF_QUERY,
        { page: 1, limit: 1 },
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
        this.entityService.getRepository(BillingEntity),
        BILLING_QUERY,
        { page: 1, limit: 1, status: EBillingStatus.PENDING },
        { access: [] },
      ).then((qb) => qb.getCount()),
      buildEntityQuery(
        this.entityService.getRepository(BillingEntity),
        BILLING_QUERY,
        { page: 1, limit: 1, status: EBillingStatus.PAID },
        { access: [] },
      ).then((qb) =>
        qb
          .andWhere('billing."createdAt" >= :monthStart', { monthStart })
          .select("COALESCE(SUM(billing.amount), 0)", "total")
          .getRawOne<{ total: string }>(),
      ),
      buildEntityQuery(
        this.entityService.getRepository(BillingEntity),
        BILLING_QUERY,
        { page: 1, limit: 5 },
        { access: [] },
      ).then((qb) => qb.take(5).getMany()),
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
    ]);

    return {
      overview: {
        totalClients,
        activeClientSubscriptions,
        totalStaff,
        lowStockProducts,
        pendingBillings,
        paidRevenueThisMonth: Number(paidRevenueRow?.total ?? 0),
      },
      recentBillings: recentBillingsRaw.map((billing) => ({
        id: billing.id,
        title: billing.title,
        amount: Number(billing.amount),
        status: billing.status,
        dueDate: billing.dueDate.toISOString(),
      })),
      upcomingRenewals: upcomingRenewalsRaw.map((row) => ({
        id: row.id,
        clientName: row.client?.user?.fullName ?? "—",
        planTitle: row.clientSubscription?.title ?? "—",
        accessUntil: row.accessUntil ? row.accessUntil.toISOString() : null,
      })),
    };
  }
}
