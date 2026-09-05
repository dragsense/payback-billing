import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HS_CODES } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { HsCodeEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class HsCodesService extends LookupCatalogService<HsCodeEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: HsCodeEntity,
      moduleName: "hs-codes",
      endpoint: "/api/hs-codes",
      alias: "hsCode",
      seedValues: HS_CODES,
      label: "HsCodesService",
    });
  }
}
