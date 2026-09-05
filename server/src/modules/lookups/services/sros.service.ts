import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SRO_NOS } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { SroEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class SrosService extends LookupCatalogService<SroEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: SroEntity,
      moduleName: "sros",
      endpoint: "/api/sros",
      alias: "sro",
      seedValues: SRO_NOS,
      label: "SrosService",
    });
  }
}
