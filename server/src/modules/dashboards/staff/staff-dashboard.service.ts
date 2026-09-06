import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  EBillingStatus,
  EResource,
  type IStaffDashboardStats,
} from "@payback-billing/contracts";
import { IsNull, Repository } from "typeorm";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { ClientEntity } from "../../clients/entities";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { ProductEntity } from "../../products/entities";

@Injectable()
export class StaffDashboardService implements OnModuleInit {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    @InjectRepository(ClientSubscriptionEntity)
    private readonly clientSubscriptions: Repository<ClientSubscriptionEntity>,
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(BillingEntity)
    private readonly billings: Repository<BillingEntity>,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  async getStats(): Promise<IStaffDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    if (!tenantId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const [
      totalClients,
      activeClientSubscriptions,
      pendingBillings,
      lowStockProducts,
      upcomingRenewalsRaw,
    ] = await Promise.all([
      this.clients.count({ where: { tenantId, deletedAt: IsNull() } }),
      this.clientSubscriptions.count({
        where: { tenantId, deletedAt: IsNull(), isActive: true },
      }),
      this.billings.count({
        where: {
          tenantId,
          deletedAt: IsNull(),
          status: EBillingStatus.PENDING,
        },
      }),
      this.products
        .createQueryBuilder("product")
        .where("product.tenantId = :tenantId", { tenantId })
        .andWhere("product.deletedAt IS NULL")
        .andWhere("product.reorderLevel IS NOT NULL")
        .andWhere("product.quantityOnHand <= product.reorderLevel")
        .getCount(),
      this.clientSubscriptions.find({
        where: { tenantId, deletedAt: IsNull(), isActive: true },
        order: { accessUntil: "ASC" },
        take: 5,
        relations: ["client", "client.user", "clientSubscription"],
      }),
    ]);

    return {
      totalClients,
      activeClientSubscriptions,
      pendingBillings,
      lowStockProducts,
      upcomingRenewals: upcomingRenewalsRaw.map((row) => ({
        id: row.id,
        clientName: row.client?.user?.fullName ?? "—",
        planTitle: row.clientSubscription?.title ?? "—",
        accessUntil: row.accessUntil ? row.accessUntil.toISOString() : null,
      })),
    };
  }
}
