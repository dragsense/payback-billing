import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ITEM_NOS } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { ItemNoEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";

@Injectable()
export class ItemNosService extends LookupCatalogService<ItemNoEntity> {
  constructor(entityService: EntityService, config: ConfigService) {
    super(entityService, config, {
      entity: ItemNoEntity,
      moduleName: "item-nos",
      endpoint: "/api/item-nos",
      alias: "itemNo",
      seedValues: ITEM_NOS,
      label: "ItemNosService",
    });
  }
}
