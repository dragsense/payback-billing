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
import { ConfigService } from "@nestjs/config";
import type { AppConfig, TenantConfig } from "../../config";
import {
  EPermissionExtraAction,
  EResource,
  domainErrorMessage,
  domainSchema,
  normalizeHost,
  ESubscriptionAssignmentStatus,
  EUserLevels,
  type IMessageResponse,
  type TBusinessListQuery,
  type ICreateBusinessResponse,
  type TCreateBusinessData,
  type TQuery,
  type TUpdateBusinessData,
  type IBusiness,
  type ICompany,
  type ICustomDomainDns,
  type IImpersonationLink,
  type TCompanyFieldsData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import {
  BaseBusinessService,
  BaseUsersService,
  BusinessEntity,
  PermissionsService,
  UserEntity,
} from "../../common/base";
import { DomainEventRegistry, EventService } from "../../common/events";
import { ScheduleService } from "../../common/schedule";
import { BusinessFeaturesService } from "../business-features";
import { CompaniesService } from "../companies";
import { UsersService } from "../users/users.service";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities";
import { TokenService } from "../auth/services/tokens.service";

/** SPA page that exchanges the token — mirrors client `PUBLIC_ROUTES.IMPERSONATE`. */
const IMPERSONATE_PAGE_PATH = "/auth/impersonate";

@Injectable()
export class BusinessService implements OnModuleInit {
  private readonly logger = new Logger(BusinessService.name);

  constructor(
    private readonly businesses: BaseBusinessService,
    private readonly companies: CompaniesService,
    private readonly businessFeatures: BusinessFeaturesService,
    private readonly users: UsersService,
    private readonly permissions: PermissionsService,
    private readonly events: EventService,
    private readonly schedules: ScheduleService,
    private readonly config: ConfigService,
    private readonly baseUsers: BaseUsersService,
    private readonly tokens: TokenService,
    @InjectRepository(BusinessSubscriptionEntity)
    private readonly businessSubscriptions: Repository<BusinessSubscriptionEntity>,
  ) { }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BUSINESS, {
      extraActions: [
        EPermissionExtraAction.ACTIVATE,
        EPermissionExtraAction.DEACTIVATE,
        EPermissionExtraAction.IMPERSONATE,
      ],
    });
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

  stats(query: TBusinessListQuery) {
    return this.businesses.stats(query);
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

  /**
   * The business's own company (via `business_company`), or null when it has
   * none. Loads the business first, so a missing or out-of-scope id is a 404.
   */
  /**
   * Create the company of a business that has none — e.g. one whose company
   * step failed at create. Same rules as create: owned by the business owner,
   * NTN unique across businesses, linked through `business_company`.
   */
  async createCompany(
    id: string,
    input: TCompanyFieldsData,
  ): Promise<ICompany> {
    const business = await this.get(id);
    if (await this.companies.findForBusiness(id)) {
      throw new ConflictException("This business already has a company");
    }
    if (!business.userId) {
      throw new BadRequestException("This business has no owner");
    }
    await this.companies.assertNtnAvailable(input.ntn, { kind: "business" });
    // The business's tenant, not the caller's (the platform owner creates it).
    const company = await this.companies.createFor(
      input,
      business.userId,
      business.tenantId,
    );
    await this.companies.linkToBusiness(id, company.id, business.tenantId);
    return (await this.companies.findById(company.id, true)) as unknown as ICompany;
  }

  async getCompany(id: string): Promise<ICompany | null> {
    await this.get(id);
    const company = await this.companies.findForBusiness(id);
    // Found through the business's own link, so not scoped by the caller's
    // tenant — the platform owner reads every business's company.
    return company
      ? ((await this.companies.findById(company.id, true)) as unknown as ICompany)
      : null;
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
  /**
   * What a business must add at its DNS provider to point a domain it owns here.
   *
   * Read from the server environment rather than hardcoded in the client: the
   * target differs per deployment and changes whenever the platform moves hosts,
   * and the client has no business knowing the infrastructure.
   */
  getCustomDomainDns(): ICustomDomainDns {
    const tenant = this.config.getOrThrow<TenantConfig>("tenant");
    return {
      platformDomain: tenant.platformDomain,
      aRecord: tenant.customDomain.aRecord,
      cname: tenant.customDomain.cname,
      nameservers: tenant.customDomain.nameservers,
    };
  }

  /**
   * Platform-owner "open business" — a login link for the business's ADMIN
   * user, same as old Payback's `loginToBusiness`. The caller's own session
   * is untouched; the link is opened in a new tab.
   */
  async impersonate(
    businessId: string,
    actor: Pick<UserEntity, "id" | "level">,
  ): Promise<IImpersonationLink> {
    const business = await this.businesses.findById(businessId);
    // A business owner may only open a business they own; anything else is
    // reported as missing rather than confirming it exists.
    const ownedByActor =
      actor.level !== EUserLevels.SUPER_ADMIN || business?.userId === actor.id;
    if (!business?.tenantId || !ownedByActor) {
      throw new BadRequestException("Business not found");
    }
    return this.buildImpersonationLink(business);
  }

  /**
   * Business owner (SUPER_ADMIN) "open business" — a login link for their
   * own business's ADMIN user, same as old Payback's `loginToMyBusiness`.
   */
  async impersonateOwn(currentUser: UserEntity): Promise<IImpersonationLink> {
    // Owners carry no tenant, so the business is found by its owner id.
    const business = await this.businesses.findByUserId(currentUser.id);
    if (!business?.tenantId) {
      throw new BadRequestException("Business not found for current user");
    }
    return this.buildImpersonationLink(business);
  }

  /**
   * Old Payback's `generateBusinessLoginUrl`: the link points at the
   * business's own portal — its subdomain or custom domain — so the new tab
   * gets its own (host-only) session cookies and the caller stays signed in
   * as themselves.
   */
  private async buildImpersonationLink(business: {
    tenantId: string | null;
    userId?: string | null;
    domain?: string | null;
  }): Promise<IImpersonationLink> {
    // The owner's paired ADMIN in this business's tenant, as old Payback did.
    const admin =
      business.tenantId && business.userId
        ? await this.baseUsers.findPairedAdmin(
            business.userId,
            business.tenantId,
          )
        : null;
    if (!admin || !admin.isActive) {
      throw new BadRequestException("Business has no active admin account");
    }

    const domain = business.domain?.trim().toLowerCase();
    if (!domain) {
      throw new BadRequestException(
        "Business does not have a domain configured",
      );
    }

    // The business's own portal, as old Payback did: `acme` →
    // `acme.<PLATFORM_DOMAIN>`, a custom domain used whole. Protocol, port and
    // path come from APP_URL.
    const { appUrl } = this.config.getOrThrow<AppConfig>("app");
    const { platformDomain } = this.config.getOrThrow<TenantConfig>("tenant");
    const url = new URL(`${appUrl.replace(/\/$/, "")}${IMPERSONATE_PAGE_PATH}`);
    url.hostname = domain.includes(".") ? domain : `${domain}.${platformDomain}`;
        console.log("Finding user by ID:", admin.id); // Debugging log

    url.searchParams.set(
      "token",
      await this.tokens.signImpersonationToken(admin.id),
    );
    return { redirectUrl: url.toString() };
  }

  /**
   * Whether the business's active plan includes a domain of its own.
   *
   * A business with no active plan has nothing entitling it to one, so the answer
   * is no — it can still use a label under the platform domain, which costs
   * nothing and always works.
   */
  private async allowsCustomDomain(businessId: string | null): Promise<boolean> {
    if (!businessId) return false;
    const active = await this.businessSubscriptions.findOne({
      where: {
        businessId,
        status: ESubscriptionAssignmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
      relations: ["subscription"],
    });
    return Boolean(active?.subscription?.supportsCustomDomain);
  }

  /**
   * Apply the shared domain rules with the facts only the server has: the real
   * platform domain, and whether the plan includes a custom domain.
   *
   * `domainSchema` is the same factory the form builds from, so a value accepted
   * here is accepted there and the wording matches. The static
   * `createBusinessSchema` has already checked shape by this point — a request
   * body is parsed long before the business's plan is loaded — so this adds only
   * the two rules that need runtime context.
   *
   * Notably this is what stops a business claiming a host under the platform
   * domain: `acme` is stored and resolves to `acme.<platform>`, and storing the
   * full form would make the two representations ambiguous.
   */
  private async assertDomainAllowed(
    domain: string | undefined,
    businessId: string | null,
  ): Promise<void> {
    if (!domain) return;
    const tenant = this.config.getOrThrow<TenantConfig>("tenant");

    const parsed = domainSchema({
      platformDomain: tenant.platformDomain,
      allowCustomDomain: await this.allowsCustomDomain(businessId),
    }).safeParse(domain);

    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues[0]?.message ?? "Invalid domain",
      );
    }

    // The schema knows only the built-in reserved labels — it runs in the form
    // too, where there is no env. This deployment's own list
    // (`RESERVED_SUBDOMAINS`) is checked here, the one place that can read it.
    if (tenant.reservedSubdomains.includes(normalizeHost(domain))) {
      throw new BadRequestException(domainErrorMessage("reserved"));
    }
  }

  async create(
    input: TCreateBusinessData,
  ): Promise<ICreateBusinessResponse> {
    // No business row yet, so no plan — only a platform label at create.
    await this.assertDomainAllowed(input.domain, null);
    // Checked before anything is written: a taken NTN rejects the whole create
    // with a 409 instead of leaving a business without a company. Business
    // NTNs are unique across all businesses — they carry no tenant.
    await this.companies.assertNtnAvailable(input.company?.ntn, {
      kind: "business",
    });
    const tenantId = randomUUID();
    let owner!: UserEntity;
    let password: string | null = null;

    const business = await this.businesses.create(
      {
        ...input,
        tenantId,
      },
      {
        beforeCreate: async (data, manager) => {
          // The owner is either picked from the dropdown or created here. An
          // existing owner is reused as-is: owners carry no tenant, so one
          // person can own any number of businesses.
          const resolved = await this.users.resolveOwnerRef(
            input.user,
            EUserLevels.SUPER_ADMIN,
            manager,
          );
          owner = resolved.user;
          password = resolved.password;

          // Paired ADMIN account — logs in on this business's subdomain to
          // manage clients/billing, while the SUPER_ADMIN owner stays on the
          // main domain. Email is unique per tenant, so the owner (no tenant)
          // and this row can share it, and an owner picked for a second
          // business still gets its own ADMIN row in the new tenant.
          await this.users.createUser({
            firstName: owner.firstName,
            lastName: owner.lastName,
            email: owner.email,
            ...(password ? { password } : null),
            refUserId: owner.id,
            isPlatformOwner: false,
            isAdministrative: true,
            tenantId
          }, EUserLevels.ADMIN, manager);
          return { ...data, userId: owner.id };
        },
        // Same transaction as the business and its users: if the company or
        // its link fails, nothing is saved — no business without a company.
        afterCreate: async (saved, manager) => {
          if (!input.company) return;
          const company = await this.companies.createFor(
            input.company,
            owner.id,
            saved.tenantId,
            undefined,
            manager,
          );
          await this.companies.linkToBusiness(
            saved.id,
            company.id,
            saved.tenantId,
            manager,
          );
        },
      },
    );

    // No overrides is the common case and needs no row — `get` reads a
    // missing row as empty lists.
    if (
      input.features?.includeFeatures?.length ||
      input.features?.excludeFeatures?.length
    ) {
      try {
        await this.businessFeatures.update(business.id, input.features);
      } catch (error) {
        this.logger.error(
          `Feature overrides failed for business ${business.id}: ${error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    this.events.emitEntity({
      source: "business",
      operation: "credentials.created",
      entityId: business.id,
      tableName: "businesses",
      data: { tempPassword: password ?? null },
    });

    this.logger.log(`Business created: ${business.id}`);
    return {
      message: "Business created successfully",
      // Only a newly created owner has credentials to show; an existing one
      // keeps the password they already log in with.
      ...(password
        ? { credentials: { email: owner.email, password } }
        : null),
    };
  }

  async update(
    id: string,
    input: TUpdateBusinessData,
  ): Promise<IMessageResponse> {
    const existing = await this.businesses.get(id);
    // The platform's own site is resolved by the flag, not its domain — but
    // the domain stays as seeded.
    if (
      existing.isPlatform &&
      input.domain !== undefined &&
      input.domain !== existing.domain
    ) {
      throw new BadRequestException(
        "The platform's own business keeps its domain",
      );
    }
    await this.assertDomainAllowed(input.domain, id);

    // The owner and the company are edited through their own endpoints.
    await this.businesses.update(id, input);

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
