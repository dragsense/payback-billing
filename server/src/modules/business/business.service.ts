import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { IsNull, Repository } from "typeorm";
import {
  EResource,
  ESubscriptionAssignmentStatus,
  EUserLevels,
  type IMessageResponse,
  type TBusinessListQuery,
  type ICreateBusinessResponse,
  type TCreateBusinessData,
  type TQuery,
  type TUpdateBusinessData,
  type IBusiness
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import {
  BaseBusinessService,
  BusinessEntity,
  PermissionsService,
  UserEntity,
} from "../../common/base";
import { DomainEventRegistry, EventService } from "../../common/events";
import { ScheduleService } from "../../common/schedule";
import { CompanyInformationService } from "../company-information";
import { UsersService } from "../users/users.service";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities";

@Injectable()
export class BusinessService implements OnModuleInit {
  private readonly logger = new Logger(BusinessService.name);

  constructor(
    private readonly businesses: BaseBusinessService,
    private readonly companyInformation: CompanyInformationService,
    private readonly users: UsersService,
    private readonly permissions: PermissionsService,
    private readonly events: EventService,
    private readonly schedules: ScheduleService,
    @InjectRepository(BusinessSubscriptionEntity)
    private readonly businessSubscriptions: Repository<BusinessSubscriptionEntity>,
  ) { }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BUSINESS);
    ActivityLogRegistry.register({
      module: "businesses",
      endpoints: ["/api/businesses"],
      methods: ["POST", "PUT", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "businesses",
      events: {
        endpoint: "/api/businesses",
        source: "business",
        operations: ["credentials.created", "activated", "cancelled"],
      },
    });
  }

  list(query: TBusinessListQuery) {
    return this.businesses.list(
      { ...query, _relations: query._relations ?? ["user"] }
    );
  }

  async get(id: string, query: Partial<TQuery> = {}): Promise<IBusiness> {
    return this.businesses.get(id, {
      ...query,
      _relations: query._relations ?? ["user"]
    });

  }

  findById(id: string): Promise<BusinessEntity | null> {
    return this.businesses.findById(id);
  }

  findByUserId(userId: string): Promise<BusinessEntity | null> {
    return this.businesses.findByUserId(userId);
  }

  findByTenantId(tenantId: string): Promise<BusinessEntity | null> {
    return this.businesses.findByTenantId(tenantId);
  }

  /**
   * Owner via beforeCreate; welcome email via manual
   * `business.credentials.created` emit.
   */
  async create(
    input: TCreateBusinessData,
  ): Promise<ICreateBusinessResponse> {
    const tenantId = randomUUID();
    let owner!: UserEntity;
    let password!: string;

    const business = await this.businesses.create(
      {
        ...input,
        tenantId,
      },
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createUser(
            input.user,
            EUserLevels.SUPER_ADMIN,
            manager,
          );
          owner = created.user;
          password = created.password;
          // Paired ADMIN account (same email/password, same tenant) — logs
          // in on this business's subdomain to manage clients/billing, while
          // the SUPER_ADMIN owner stays on the main domain. Email is unique
          // per tenant, so the owner (no tenant) and this row can share it.
          await this.users.createUser({
            ...input.user,
            password,
            refUserId: owner.id,
            isPlatformOwner: false,
            isAdministrative: true,
            tenantId
          }, EUserLevels.ADMIN, manager);
          return { ...data, userId: owner.id };
        },
      },
    );

    if (input.companyInformation && owner) {
      try {
        await this.companyInformation.upsertForUser(
          owner.id,
          input.companyInformation,
          tenantId,
        );
      } catch (error) {
        this.logger.error(
          `Company information failed for business ${business.id}: ${error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    this.events.emitEntity({
      source: "business",
      operation: "credentials.created",
      entityId: business.id,
      tableName: "businesses",
      data: { tempPassword: password },
    });

    this.logger.log(`Business created: ${business.id}`);
    return {
      message: "Business created successfully",
      credentials: { email: owner.email, password },
    };
  }

  async update(
    id: string,
    input: TUpdateBusinessData,
  ): Promise<IMessageResponse> {
    const { user, companyInformation, ...businessData } = input;
    const existing = await this.businesses.get(id);

    await this.businesses.update(id, businessData);

    try {
      if (user && existing.userId) {
        await this.users.updateUser(existing.userId, user);
      }
      if (companyInformation && existing.userId) {
        const { removeCompanyLogo: _remove, ...company } = companyInformation;
        await this.companyInformation.upsertForUser(
          existing.userId,
          company,
          existing.tenantId,
        );
      }
    } catch (error) {
      throw new BadRequestException(
        `Failed to update user/company: ${error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    }

    this.logger.log(`Business updated: ${existing.id}`);
    return { message: "Business updated successfully" };
  }

  /**
   * Delete / deactivate policy: a business with an ACTIVE subscription must
   * have it suspended (or cancelled) first, so billing never stops silently.
   */
  private async assertNoActiveSubscription(
    businessId: string,
    action: "deactivate" | "delete",
  ): Promise<void> {
    const active = await this.businessSubscriptions.exist({
      where: {
        businessId,
        status: ESubscriptionAssignmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
    });
    if (active) {
      throw new ConflictException(
        `This business has an active subscription. Suspend the subscription first, then ${action} the business.`,
      );
    }
  }

  /**
   * Soft delete — the owner (and paired subdomain admin) can't log in until
   * restored, and every active schedule in the tenant is cancelled.
   */
  async remove(id: string): Promise<IMessageResponse> {
    await this.assertNoActiveSubscription(id, "delete");
    const row = await this.businesses.remove(id);
    if (row.userId) await this.users.setActive(row.userId, false);
    const cancelled = row.tenantId
      ? await this.schedules.cancelActiveByTenant(row.tenantId)
      : 0;
    this.logger.log(`Business removed: ${id} (${cancelled} schedules cancelled)`);
    return {
      message: `Business removed successfully. ${cancelled} schedule(s) cancelled.`,
    };
  }

  /**
   * Deactivate blocks the owner's login (`users.isActive`) and cancels every
   * active schedule in the business's tenant. Activate only restores login —
   * cancelled schedules stay cancelled.
   */
  async setActive(id: string, active: boolean): Promise<IMessageResponse> {
    if (!active) await this.assertNoActiveSubscription(id, "deactivate");
    const business = await this.businesses.get(id);
    if (business.userId) await this.users.setActive(business.userId, active);

    let cancelled = 0;
    if (!active && business.tenantId) {
      cancelled = await this.schedules.cancelActiveByTenant(business.tenantId);
    }

    this.logger.log(
      `Business ${active ? "activated" : "deactivated"}: ${id}${active ? "" : ` (${cancelled} schedules cancelled)`}`,
    );
    return {
      message: active
        ? "Business activated successfully"
        : `Business deactivated successfully. ${cancelled} schedule(s) cancelled.`,
    };
  }

  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.businesses.restore(id);
    if (row.userId) await this.users.setActive(row.userId, true);
    this.logger.log(`Business restored: ${id}`);
    return { message: "Business restored successfully" };
  }
}
