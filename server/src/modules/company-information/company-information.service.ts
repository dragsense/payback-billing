import {
  ConflictException,
  Injectable,
  OnModuleInit,
} from "@nestjs/common";
import type { TCreateCompanyInformationData } from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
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

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(
      CompanyInformationEntity,
      COMPANY_INFORMATION_QUERY,
    );
  }

  async onModuleInit() {
    ActivityLogRegistry.register({
      module: "company-information",
      endpoints: ["/api/company-information"],
      methods: ["POST", "PUT", "PATCH", "DELETE"],
    });
  }

  findByUserId(userId: string): Promise<CompanyInformationEntity | null> {
    return this.entity.getRepository().findOne({
      where: { userId, deletedAt: IsNull() },
    });
  }

  findByNtn(ntn: string): Promise<CompanyInformationEntity | null> {
    return this.entity.getRepository().findOne({
      where: { ntn, deletedAt: IsNull() },
    });
  }

  /** Upsert for a user — uniqueness checks only; body already schema-validated. */
  async upsertForUser(
    userId: string,
    input: TCreateCompanyInformationData,
    tenantId?: string | null,
  ): Promise<CompanyInformationEntity> {
    if (input.ntn) {
      const taken = await this.findByNtn(input.ntn);
      if (taken && taken.userId !== userId) {
        throw new ConflictException(
          `A user with NTN "${input.ntn}" already exists. NTN must be unique.`,
        );
      }
    }

    const existing = await this.findByUserId(userId);
    const row = {
      ...input,
      companyName: input.companyName ?? null,
      tenantId: tenantId ?? null,
    };

    if (existing) {
      return this.entity.update(existing.id, row);
    }

    return this.entity.create({ userId, ...row });
  }
}
