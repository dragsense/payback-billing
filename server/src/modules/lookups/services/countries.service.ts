import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { COUNTRIES } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { CountryEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class CountriesService extends LookupCatalogService<CountryEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: CountryEntity,
      moduleName: "countries",
      endpoint: "/api/countries",
      alias: "country",
      seedValues: COUNTRIES,
      label: "CountriesService",
    });
  }

  /** The row for a seeded country name — what the province seed links against. */
  findByValue(value: string): Promise<CountryEntity | null> {
    return this.entity.getRepository().findOne({ where: { value } });
  }
}
