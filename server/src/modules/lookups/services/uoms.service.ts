import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { UOMS } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { UomEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class UomsService extends LookupCatalogService<UomEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: UomEntity,
      moduleName: "uoms",
      endpoint: "/api/uoms",
      alias: "uom",
      seedValues: UOMS,
      label: "UomsService",
    });
  }
}
