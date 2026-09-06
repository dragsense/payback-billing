import { Injectable } from "@nestjs/common";
import type { TUpdateCustomizationData } from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessThemeEntity } from "./entities";

export const BUSINESS_THEME_QUERY: EntityQueryConfig = {
  alias: "businessTheme",
  searchable: ["title"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

@Injectable()
export class BusinessThemesService {
  private readonly entity: IBoundEntityService<BusinessThemeEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(BusinessThemeEntity, BUSINESS_THEME_QUERY);
  }

  getByBusinessId(businessId: string): Promise<BusinessThemeEntity | null> {
    return this.entity.getRepository().findOne({
      where: { businessId, deletedAt: IsNull() },
      relations: ["logoLight", "logoDark", "favicon"],
    });
  }

  async upsertForBusiness(
    businessId: string,
    input: NonNullable<TUpdateCustomizationData["presentation"]>,
  ): Promise<BusinessThemeEntity> {
    const existing = await this.entity.getRepository().findOne({
      where: { businessId, deletedAt: IsNull() },
    });

    if (existing) {
      return this.entity.update(existing.id, input);
    }
    return this.entity.create({ businessId, ...input });
  }

  async resetForBusiness(businessId: string): Promise<void> {
    const existing = await this.entity.getRepository().findOne({
      where: { businessId, deletedAt: IsNull() },
    });
    if (!existing) return;
    await this.entity.update(existing.id, {
      title: null,
      logoLightId: null,
      logoDarkId: null,
      faviconId: null,
      primaryColorLight: null,
      primaryColorDark: null,
      secondaryColorLight: null,
      secondaryColorDark: null,
      fontFamily: null,
      fontUrl: null,
    });
  }
}
