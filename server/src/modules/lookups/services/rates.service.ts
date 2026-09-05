import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PERCENTAGE_RATES } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { RateEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class RatesService extends LookupCatalogService<RateEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: RateEntity,
      moduleName: "rates",
      endpoint: "/api/rates",
      alias: "rate",
      seedValues: PERCENTAGE_RATES.map(String),
      label: "RatesService",
    });
  }
}
