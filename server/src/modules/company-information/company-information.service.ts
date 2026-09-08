import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EIntegrationType,
  EResource,
  type ICompanyInformation,
  type TCreateCompanyInformationData,
} from "@payback-billing/contracts";
import { IsNull, Not } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { CompanyInformationEntity } from "./entities";

export const COMPANY_INFORMATION_QUERY: EntityQueryConfig = {
  alias: "company",
  restrictedFields: [],
  searchable: ["companyName", "ntn"],
  sortable: ["createdAt", "updatedAt", "companyName"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

@Injectable()
export class CompanyInformationService implements OnModuleInit {
  private readonly entity: IBoundEntityService<CompanyInformationEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      CompanyInformationEntity,
      COMPANY_INFORMATION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.COMPANY_INFORMATION);
    ActivityLogRegistry.register({
      module: "company-information",
      endpoints: ["/api/company-information"],
      methods: ["POST", "PUT", "PATCH", "DELETE"],
    });
  }

  /**
   * One profile for a user. `integrationType` `null` is the default profile —
   * an integration profile never falls back to it, so a caller that needs the
   * FBR profile gets `null` when only the default exists.
   */
  findByUserId(
    userId: string,
    integrationType: EIntegrationType | null = null,
  ): Promise<ICompanyInformation | null> {
    // `applyEntityKey` turns a `null` value into `IS NULL`, which is exactly
    // how the default profile is stored.
    return this.entity.get({ userId, integrationType }, { access: [] });
  }

  /** Same as `findByUserId`, but a missing profile is an error. */
  async requireForUser(
    userId: string,
    integrationType: EIntegrationType | null = null,
  ): Promise<ICompanyInformation> {
    const found = await this.findByUserId(userId, integrationType);
    if (!found) {
      throw new NotFoundException(
        integrationType
          ? `No ${integrationType} company information for this user`
          : "No company information for this user",
      );
    }
    return found;
  }

  /** Every profile a user holds — default first, then the integrations. */
  async listByUserId(userId: string): Promise<CompanyInformationEntity[]> {
    const rows = await this.entity.getRepository().find({
      where: { userId, deletedAt: IsNull() },
    });
    return rows.sort((a, b) =>
      (a.integrationType ?? "").localeCompare(b.integrationType ?? ""),
    );
  }

  /**
   * Global NTN lookups — must see every tenant's rows, not just the caller's,
   * so they stay unscoped (like the business subdomain check).
   *
   * An NTN belongs to exactly one user but may repeat across that user's
   * profiles, so a plain `findByNtn` can legitimately match several rows;
   * it returns one of them and is only used for the ownership check.
   */
  findByNtn(ntn: string): Promise<CompanyInformationEntity | null> {
    return this.entity.getRepository().findOne({
      where: { ntn, deletedAt: IsNull() },
    });
  }

  /** The row matching an NTN *for one profile* — what the import resolves on. */
  findByNtnForIntegration(
    ntn: string,
    integrationType: EIntegrationType | null = null,
  ): Promise<CompanyInformationEntity | null> {
    return this.entity.getRepository().findOne({
      where: {
        ntn,
        integrationType: integrationType ?? IsNull(),
        deletedAt: IsNull(),
      },
    });
  }

  /**
   * Upsert one profile for a user — uniqueness checks only; body already
   * schema-validated. Callers that write an integration profile are
   * responsible for having checked the business has that integration
   * (`BusinessIntegrationsService.assertEnabledForTenant`).
   */
  async upsertForUser(
    userId: string,
    input: TCreateCompanyInformationData,
    tenantId?: string | null,
    integrationType: EIntegrationType | null = null,
  ): Promise<CompanyInformationEntity> {
    if (input.ntn) {
      // An NTN may repeat across this user's own profiles, never across users.
      const taken = await this.entity.getRepository().findOne({
        where: { ntn: input.ntn, userId: Not(userId), deletedAt: IsNull() },
      });
      if (taken) {
        throw new ConflictException(
          `A user with NTN "${input.ntn}" already exists. NTN must be unique.`,
        );
      }
    }

    const existing = await this.findByUserId(userId, integrationType);
    const row = {
      ...input,
      companyName: input.companyName ?? null,
      integrationType,
      tenantId: tenantId ?? null,
    };

    if (existing) {
      return this.entity.update(existing.id, row);
    }

    return this.entity.create({ userId, ...row });
  }
}
