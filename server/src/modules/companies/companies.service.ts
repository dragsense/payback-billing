import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  ECompanyType,
  EResource,
  EUserLevels,
  companyListQuerySchema,
  filtersFromListSchema,
  type ICompany,
  type IPaginatedResponse,
  type TCompanyFields,
  type TCompanyFieldsData,
  type TCompanyListQuery,
  type TCreateCompanyData,
  type TCreateCompanyResponse,
  type TQuery,
  type TUpdateCompanyData,
} from "@payback-billing/contracts";
import { IsNull, Not, type EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { UsersService } from "../users/users.service";
import { BusinessIntegrationEntity } from "../business-integrations/entities";
import { BusinessCompanyEntity, CompanyEntity } from "./entities";

export const COMPANY_QUERY: EntityQueryConfig = {
  alias: "company",
  restrictedFields: ["user.password"],
  searchable: ["companyName", "ntn", "user.fullName", "user.email"],
  sortable: ["createdAt", "updatedAt", "companyName"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(companyListQuerySchema),
  access: (userLevel: number, userId?: string) => userLevel === EUserLevels.SUPER_ADMIN || userLevel === EUserLevels.CLIENT
    ? {
      type: "eq",
      column: "userId",
      value: userId
    }
    : []
};

/**
 * A business owner sits in the platform's tenant, but their business's company
 * lives in the business's tenant — so for them the tenant filter is lifted and
 * the `userId` access scope above is what narrows the rows.
 */
function ownerScope(): { skipTenantScope?: boolean } {
  return RequestContext.get("userLevel") === EUserLevels.SUPER_ADMIN
    ? { skipTenantScope: true }
    : {};
}

/** Where a company's NTN uniqueness is judged from. */
export type CompanyNtnScope =
  /** Unique per tenant, checked through `clients`. */
  | { kind: "client"; tenantId: string | null; excludeCompanyId?: string }
  /** Unique globally, checked through `business_company`. */
  | { kind: "business"; excludeCompanyId?: string }
  /** No constraint — a business may file the same NTN with several authorities. */
  | { kind: "integration" };

@Injectable()
export class CompaniesService implements OnModuleInit {
  private readonly logger = new Logger(CompaniesService.name);
  private readonly entity: IBoundEntityService<CompanyEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly users: UsersService,
  ) {
    this.entity = this.entityService.bind(CompanyEntity, COMPANY_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.COMPANY);
    ActivityLogRegistry.register({
      module: "companies",
      endpoints: ["/api/companies"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TCompanyListQuery): Promise<IPaginatedResponse<ICompany>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      ownerScope(),
    ) as unknown as Promise<IPaginatedResponse<ICompany>>;
  }

  /** The list page's figures, over the companies its filters match. */
  stats(query: TCompanyListQuery) {
    return this.entity.stats(
      query,
      {
        sellers: countWhere(`"company"."type" = '${ECompanyType.SELLER}'`),
        buyers: countWhere(`"company"."type" = '${ECompanyType.BUYER}'`),
        registered: countWhere(`"company"."isRegistered" = true`),
      },
      ownerScope(),
    );
  }

  get(id: string, query: Partial<TQuery> = {}): Promise<ICompany> {
    return this.entity.require(id, {
      ...ownerScope(),
      _relations: query._relations ?? ["user", "companyLogo"],
    }) as unknown as Promise<ICompany>;
  }

  findById(id: string, skipTenantScope: boolean = false): Promise<CompanyEntity | null> {
    return this.entity.get(id, { _relations: ["user", "companyLogo"], skipTenantScope }) as Promise<CompanyEntity | null>;
  }

  /** Every company one user owns — a person may be a client of several businesses. */
  listByUser(userId: string): Promise<CompanyEntity[]> {
    return this.entity.getRepository().find({
      where: { userId, deletedAt: IsNull() },
      order: { createdAt: "ASC" },
    });
  }

  /**
   * POST /companies — a standalone company for an owner who is either picked or
   * created here. Defaults to a `BUYER`, which is what the billing form's inline
   * create produces.
   */
  async create(input: TCreateCompanyData): Promise<TCreateCompanyResponse> {
    const { owner, type, ...fields } = input;
    const level =
      type === ECompanyType.SELLER ? EUserLevels.SUPER_ADMIN : EUserLevels.CLIENT;

    const resolved = await this.users.resolveOwnerRef(owner, level);
    const row = await this.createFor(
      fields,
      resolved.user.id,
      resolved.user.tenantId ?? null,
      type ?? ECompanyType.BUYER,
    );

    return {
      message: "Company created successfully",
      id: row.id,
      ...(resolved.password
        ? { credentials: { email: resolved.user.email, password: resolved.password } }
        : null),
    };
  }

  /**
   * Insert a company. `manager` is passed when the caller is inside a
   * transaction — business and client create both are.
   */
  createFor(
    fields: Partial<TCompanyFieldsData>,
    userId: string | null,
    tenantId: string | null,
    type: ECompanyType = ECompanyType.BUYER,
    manager?: EntityManager,
  ): Promise<CompanyEntity> {
    const repo = manager
      ? manager.getRepository(CompanyEntity)
      : this.entity.getRepository();

    return repo.save(
      repo.create({
        ...fields,
        companyName: fields.companyName ?? null,
        /**
         * Normalised here rather than in every caller: the field arrives from a
         * form, where a cleared select is `""`, and this is the one place where
         * it becomes a column value.
         */
        integrationType: fields.integrationType || null,
        type,
        userId,
        tenantId,
      }),
    );
  }

  /**
   * Which NTN rule applies, read from the company's own links rather than from
   * the caller: unique globally among business companies, unique per tenant
   * among client companies, unconstrained for an integration's seller profile.
   *
   * It used to be asserted by whichever service owned the edit, so a direct
   * company update skipped it. Now the check lives with the column.
   */
  private async scopeForCompany(id: string): Promise<CompanyNtnScope> {
    const company = await this.entity.require(id, {});

    const linkedToBusiness = await this.entity
      .getRepository()
      .manager.getRepository(BusinessCompanyEntity)
      .findOne({ where: { companyId: id } });
    if (linkedToBusiness) return { kind: "business", excludeCompanyId: id };

    const linkedToIntegration = await this.entity
      .getRepository()
      .manager.getRepository(BusinessIntegrationEntity)
      .findOne({ where: { companyId: id } });
    if (linkedToIntegration) return { kind: "integration" };

    return {
      kind: "client",
      tenantId: company.tenantId ?? null,
      excludeCompanyId: id,
    };
  }

  async update(id: string, input: TUpdateCompanyData): Promise<ICompany> {
    // The write below is raw — 404 first unless the caller may reach the row.
    await this.get(id);
    if (input.ntn !== undefined) {
      await this.assertNtnAvailable(input.ntn, await this.scopeForCompany(id));
    }
    // `integrationType` is pulled out of the spread so the form's empty string
    // never reaches the column; the rest of the bag maps across untouched.
    const { removeCompanyLogo, integrationType, ...fields } = input;
    const repo = this.entity.getRepository();
    await repo.update(id, {
      ...fields,
      ...(integrationType !== undefined
        ? { integrationType: integrationType || null }
        : null),
      ...(removeCompanyLogo ? { companyLogoId: null } : null),
    });
    return this.get(id);
  }

  async remove(id: string): Promise<ICompany> {
    return (await this.entity.softDelete(id)) as unknown as ICompany;
  }

  /** Inverse of {@link remove}. */
  async restore(id: string): Promise<ICompany> {
    return (await this.entity.restore(id, {})) as unknown as ICompany;
  }

  // ── Links ────────────────────────────────────────────────────────────────

  /** Attach a company to a business. One each way, so this replaces any existing row. */
  async linkToBusiness(
    businessId: string,
    companyId: string,
    tenantId: string | null,
    manager?: EntityManager,
  ): Promise<BusinessCompanyEntity> {
    const repo = manager
      ? manager.getRepository(BusinessCompanyEntity)
      : this.entityService.getRepository(BusinessCompanyEntity);

    const existing = await repo.findOne({ where: { businessId } });
    if (existing) {
      await repo.update(existing.id, { companyId });
      return { ...existing, companyId };
    }
    return repo.save(repo.create({ businessId, companyId, tenantId }));
  }

  /** The business's own company, or null when it has none. */
  async findForBusiness(businessId: string): Promise<CompanyEntity | null> {
    const link = await this.entityService
      .getRepository(BusinessCompanyEntity)
      .findOne({
        where: { businessId, deletedAt: IsNull() },
        relations: ["company.user"],
      });
    return link?.company ?? null;
  }

  /**
   * The seller identity a submission files under: the integration's own
   * `SELLER` company, and nothing else — never the business's company. A
   * business may register separately with FBR and PRA, which is what the
   * per-integration company is for.
   */
  async findForIntegration(
    integrationCompanyId: string | null,
  ): Promise<CompanyEntity | null> {
    if (!integrationCompanyId) return null;
    const own = await this.findById(integrationCompanyId, true);
    return own?.type === ECompanyType.SELLER ? own : null;
  }

  // ── NTN uniqueness ───────────────────────────────────────────────────────

  /**
   * Checked through the referencing table, never on `companies` directly: the
   * same NTN is legitimate across tenants, and an integration may reuse its
   * business's number. Throws 409 on a clash.
   */
  async assertNtnAvailable(
    ntn: string | null | undefined,
    scope: CompanyNtnScope,
  ): Promise<void> {
    if (!ntn || scope.kind === "integration") return;

    const taken =
      scope.kind === "client"
        ? await this.ntnTakenByClient(ntn, scope.tenantId, scope.excludeCompanyId)
        : await this.ntnTakenByBusiness(ntn, scope.excludeCompanyId);

    if (taken) {
      throw new ConflictException(
        scope.kind === "client"
          ? `Another client in this business already uses NTN "${ntn}"`
          : `Another business already uses NTN "${ntn}"`,
      );
    }
  }

  /** Any other client in the same tenant whose company carries this NTN. */
  private async ntnTakenByClient(
    ntn: string,
    tenantId: string | null,
    excludeCompanyId?: string,
  ): Promise<boolean> {
    const qb = this.entity
      .getRepository()
      .createQueryBuilder("company")
      .innerJoin("clients", "client", 'client."companyId" = company.id')
      .where("company.ntn = :ntn", { ntn })
      .andWhere("company.deletedAt IS NULL")
      .andWhere('client."deletedAt" IS NULL');

    if (tenantId) {
      qb.andWhere('client."tenantId" = :tenantId', { tenantId });
    } else {
      qb.andWhere('client."tenantId" IS NULL');
    }
    if (excludeCompanyId) {
      qb.andWhere("company.id != :excludeCompanyId", { excludeCompanyId });
    }

    return (await qb.getCount()) > 0;
  }

  /** Any other business whose company carries this NTN — global, not per tenant. */
  private async ntnTakenByBusiness(
    ntn: string,
    excludeCompanyId?: string,
  ): Promise<boolean> {
    const qb = this.entity
      .getRepository()
      .createQueryBuilder("company")
      .innerJoin("business_company", "link", 'link."companyId" = company.id')
      .where("company.ntn = :ntn", { ntn })
      .andWhere("company.deletedAt IS NULL")
      .andWhere('link."deletedAt" IS NULL');

    if (excludeCompanyId) {
      qb.andWhere("company.id != :excludeCompanyId", { excludeCompanyId });
    }
    return (await qb.getCount()) > 0;
  }

  // ── Lookups ──────────────────────────────────────────────────────────────

  /**
   * Resolve an NTN to the buyer company of a client in this tenant — what the
   * Excel import matches each row on. Unique by the rule above, so there is at
   * most one; the join is what scopes it, rather than a check on the company's
   * own `tenantId`.
   */
  async findBuyerByNtn(
    ntn: string,
    tenantId: string | null,
  ): Promise<CompanyEntity | null> {
    const qb = this.entity
      .getRepository()
      .createQueryBuilder("company")
      .innerJoin("clients", "client", 'client."companyId" = company.id')
      .where("company.ntn = :ntn", { ntn })
      .andWhere("company.type = :type", { type: ECompanyType.BUYER })
      .andWhere("company.deletedAt IS NULL")
      .andWhere('client."deletedAt" IS NULL');

    if (tenantId) {
      qb.andWhere('client."tenantId" = :tenantId', { tenantId });
    } else {
      qb.andWhere('client."tenantId" IS NULL');
    }

    return qb.orderBy("company.createdAt", "ASC").getOne();
  }

  /**
   * A client's company in this tenant, found by the client's email or — failing
   * that — by the company's name. For imports whose rows carry no NTN.
   */
  async findBuyerByContact(
    contact: { email?: string | null; name?: string | null },
    tenantId: string | null,
  ): Promise<CompanyEntity | null> {
    const scoped = () => {
      const qb = this.entity
        .getRepository()
        .createQueryBuilder("company")
        .innerJoin("clients", "client", 'client."companyId" = company.id')
        .where("company.type = :type", { type: ECompanyType.BUYER })
        .andWhere("company.deletedAt IS NULL")
        .andWhere('client."deletedAt" IS NULL');
      if (tenantId) {
        qb.andWhere('client."tenantId" = :tenantId', { tenantId });
      } else {
        qb.andWhere('client."tenantId" IS NULL');
      }
      return qb.orderBy("company.createdAt", "ASC");
    };

    if (contact.email) {
      const byEmail = await scoped()
        .innerJoin("users", "clientUser", 'clientUser.id = client."userId"')
        .andWhere("LOWER(clientUser.email) = LOWER(:email)", {
          email: contact.email.trim(),
        })
        .getOne();
      if (byEmail) return byEmail;
    }
    if (contact.name) {
      return scoped()
        .andWhere('LOWER(company."companyName") = LOWER(:name)', {
          name: contact.name.trim(),
        })
        .getOne();
    }
    return null;
  }

  /** Companies with an NTN set, for reporting on duplicates. */
  findAllByNtn(ntn: string): Promise<CompanyEntity[]> {
    return this.entity.getRepository().find({
      where: { ntn: Not(IsNull()), deletedAt: IsNull(), ...(ntn ? { ntn } : {}) },
      order: { createdAt: "ASC" },
    });
  }
}
