import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  EBillingStatus,
  EResource,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import { IsNull, Repository } from "typeorm";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { ClientEntity } from "../../clients/entities";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { ProductEntity } from "../../products/entities";
import { StaffEntity } from "../../staff/entities";

@Injectable()
export class BusinessDashboardService implements OnModuleInit {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    @InjectRepository(ClientSubscriptionEntity)
    private readonly clientSubscriptions: Repository<ClientSubscriptionEntity>,
    @InjectRepository(StaffEntity)
    private readonly staff: Repository<StaffEntity>,
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(BillingEntity)
    private readonly billings: Repository<BillingEntity>,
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
      this.clients.count({ where: { tenantId, deletedAt: IsNull() } }),
      this.clientSubscriptions.count({
        where: { tenantId, deletedAt: IsNull(), isActive: true },
      }),
      this.staff.count({ where: { tenantId, deletedAt: IsNull() } }),
      this.products
        .createQueryBuilder("product")
        .where("product.tenantId = :tenantId", { tenantId })
        .andWhere("product.deletedAt IS NULL")
        .andWhere("product.reorderLevel IS NOT NULL")
        .andWhere("product.quantityOnHand <= product.reorderLevel")
        .getCount(),
      this.billings.count({
        where: {
          tenantId,
          deletedAt: IsNull(),
          status: EBillingStatus.PENDING,
        },
      }),
      this.billings
        .createQueryBuilder("billing")
        .where("billing.tenantId = :tenantId", { tenantId })
        .andWhere("billing.deletedAt IS NULL")
        .andWhere("billing.status = :status", { status: EBillingStatus.PAID })
        .andWhere('billing."createdAt" >= :monthStart', { monthStart })
        .select("COALESCE(SUM(billing.amount), 0)", "total")
        .getRawOne<{ total: string }>(),
      this.billings.find({
        where: { tenantId, deletedAt: IsNull() },
        order: { createdAt: "DESC" },
        take: 5,
      }),
      this.clientSubscriptions.find({
        where: { tenantId, deletedAt: IsNull(), isActive: true },
        order: { accessUntil: "ASC" },
        take: 5,
        relations: ["client", "client.user", "clientSubscription"],
      }),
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
