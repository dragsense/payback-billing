import {
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { type EntityQueryConfig } from "../../common/query";
import { WarehouseEntity } from "./entities";

export const WAREHOUSE_QUERY: EntityQueryConfig = {
  alias: "warehouse",
  searchable: ["name", "code"],
  sortable: ["createdAt", "name", "code"],
  defaultSort: { field: "name", order: "ASC" },
  filters: {},
};

/** The one warehouse a business has: stock always lives here. */
const MAIN_WAREHOUSE = { code: "MAIN", name: "Main" };

@Injectable()
export class WarehousesService {
  private readonly logger = new Logger(WarehousesService.name);
  private readonly entity: IBoundEntityService<WarehouseEntity>;

  constructor(
    private readonly entityService: EntityService,
  ) {
    this.entity = this.entityService.bind(WarehouseEntity, WAREHOUSE_QUERY);
  }

  /** Every document uses the default warehouse; there is no selection. */
  resolve(): Promise<WarehouseEntity> {
    return this.ensureDefault();
  }

  /** The default warehouse, creating "Main" if the business has none yet. */
  async ensureDefault(): Promise<WarehouseEntity> {
    const existing =
      (await this.entity.get({ isDefault: true }, { access: [] })) ??
      (await this.firstActive());
    if (existing) {
      if (!existing.isDefault) {
        return this.entity.update(
          existing.id,
          { isDefault: true },
          undefined,
          { access: [] },
        );
      }
      return existing;
    }

    const created = await this.entity.create({
      ...MAIN_WAREHOUSE,
      address: null,
      city: null,
      isDefault: true,
      isActive: true,
    });
    this.logger.log(`Default warehouse created: ${created.id}`);
    return created;
  }

  private async firstActive(): Promise<WarehouseEntity | null> {
    const page = await this.entity.list(
      { page: 1, limit: 1, sortBy: "createdAt", sortOrder: "ASC" },
      { access: [{ type: "eq", column: "isActive", value: true }] },
    );
    return page.data[0] ?? null;
  }
}
