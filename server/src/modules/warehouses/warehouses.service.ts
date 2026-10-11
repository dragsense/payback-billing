import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  filtersFromListSchema,
  warehouseListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IWarehouse,
  type IWarehouseLocation,
  type TCreateWarehouseData,
  type TCreateWarehouseLocationData,
  type TCreateWarehouseResponse,
  type TUpdateWarehouseData,
  type TUpdateWarehouseLocationData,
  type TWarehouseListQuery,
} from "@payback-billing/contracts";
import { IsNull, Not, type EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { BaseSettingsService, PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
// The entity file only — the stock module is not a dependency of this one.
import { StockBalanceEntity } from "../inventory-movements/entities/stock-balance.entity";
// A plain function: the settings module depends on this one, not the reverse.
import { readInventorySettings } from "../inventory-settings/inventory-settings.scope";
import { WarehouseEntity, WarehouseLocationEntity } from "./entities";

export const WAREHOUSE_QUERY: EntityQueryConfig = {
  alias: "warehouse",
  searchable: ["name", "code", "city"],
  sortable: ["createdAt", "updatedAt", "name", "code"],
  defaultSort: { field: "name", order: "ASC" },
  filters: filtersFromListSchema(warehouseListQuerySchema),
};

export const WAREHOUSE_LOCATION_QUERY: EntityQueryConfig = {
  alias: "warehouseLocation",
  searchable: ["code", "name"],
  sortable: ["createdAt", "code"],
  defaultSort: { field: "code", order: "ASC" },
  filters: {
    warehouseId: { type: "eq", column: "warehouseId" },
  },
};

/** What the business's first warehouse is called until someone renames it. */
const MAIN_WAREHOUSE = { code: "MAIN", name: "Main" };

@Injectable()
export class WarehousesService implements OnModuleInit {
  private readonly logger = new Logger(WarehousesService.name);
  private readonly entity: IBoundEntityService<WarehouseEntity>;
  private readonly locationEntity: IBoundEntityService<WarehouseLocationEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly settings: BaseSettingsService,
  ) {
    this.entity = this.entityService.bind(WarehouseEntity, WAREHOUSE_QUERY);
    this.locationEntity = this.entityService.bind(
      WarehouseLocationEntity,
      WAREHOUSE_LOCATION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.WAREHOUSES);
    ActivityLogRegistry.register({
      module: "warehouses",
      endpoints: ["/api/warehouses"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TWarehouseListQuery): Promise<IPaginatedResponse<IWarehouse>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["locations"] },
      { access: [] },
    );
  }

  /** The list page's figures, over the warehouses its filters match. */
  stats(query: TWarehouseListQuery) {
    return this.entity.stats(
      query,
      {
        active: countWhere(`"warehouse"."isActive" = true`),
        inactive: countWhere(`"warehouse"."isActive" = false`),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IWarehouse> {
    return this.entity.require(id, { access: [], _relations: ["locations"] });
  }

  /**
   * The warehouse a document should use: the one it names, or the business's
   * default. With multiple warehouses switched off there is only the default,
   * whatever was asked for.
   */
  async resolve(warehouseId?: string | null): Promise<WarehouseEntity> {
    const { multiWarehouse } = await readInventorySettings(this.settings);
    if (!multiWarehouse || !warehouseId) return this.ensureDefault();

    const warehouse = await this.entity.require(warehouseId, { access: [] });
    if (!warehouse.isActive) {
      throw new BadRequestException(
        `Warehouse "${warehouse.name}" is not active`,
      );
    }
    return warehouse;
  }

  /**
   * The business's default warehouse, creating "Main" if it has none yet —
   * called when inventory is first switched on, and by anything that needs
   * somewhere to put stock.
   */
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

  async create(input: TCreateWarehouseData): Promise<TCreateWarehouseResponse> {
    const { multiWarehouse } = await readInventorySettings(this.settings);
    const existing = await this.entity.list(
      { page: 1, limit: 1 },
      { access: [] },
    );
    if (!multiWarehouse && existing.total > 0) {
      throw new BadRequestException(
        "Turn on multiple warehouses in the inventory settings to add another one",
      );
    }
    await this.assertCodeFree(input.code);

    // The first warehouse is the default whether or not it was asked to be.
    const isDefault = input.isDefault === true || existing.total === 0;
    const row = await this.entity.create(
      {
        code: input.code,
        name: input.name,
        address: input.address ?? null,
        city: input.city ?? null,
        isDefault,
        isActive: isDefault ? true : (input.isActive ?? true),
      },
      {
        afterCreate: async (saved, manager) => {
          if (saved.isDefault) await this.clearOtherDefaults(saved.id, manager);
        },
      },
    );
    this.logger.log(`Warehouse created: ${row.id}`);
    return { message: "Warehouse created successfully", id: row.id };
  }

  async update(
    id: string,
    input: TUpdateWarehouseData,
  ): Promise<TCreateWarehouseResponse> {
    const existing = await this.entity.require(id, { access: [] });
    if (input.code !== undefined && input.code !== existing.code) {
      await this.assertCodeFree(input.code);
    }
    // A business always has a default: it is moved by making another
    // warehouse the default, never by switching this one off.
    if (existing.isDefault && input.isDefault === false) {
      throw new BadRequestException(
        "Make another warehouse the default instead of unsetting this one",
      );
    }
    const becomesDefault = input.isDefault === true;
    if ((existing.isDefault || becomesDefault) && input.isActive === false) {
      throw new BadRequestException("The default warehouse must stay active");
    }

    const row = await this.entity.update(
      id,
      { ...input },
      {
        afterUpdate: async (saved, manager) => {
          if (becomesDefault) await this.clearOtherDefaults(saved.id, manager);
        },
      },
      { access: [] },
    );
    this.logger.log(`Warehouse updated: ${row.id}`);
    return { message: "Warehouse updated successfully", id: row.id };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    if (existing.isDefault) {
      throw new BadRequestException("The default warehouse can't be deleted");
    }
    await this.assertNoStock({ warehouseId: id }, existing.name);
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Warehouse deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Warehouse restored successfully" };
  }

  // ── Racks / bins ────────────────────────────────────────────────────────

  /** A rack that belongs to this warehouse and is in use — or a 400. */
  async requireLocation(
    warehouseId: string,
    locationId: string,
  ): Promise<WarehouseLocationEntity> {
    const location = await this.locationEntity.require(
      { id: locationId, warehouseId },
      { access: [] },
    );
    if (!location.isActive) {
      throw new BadRequestException(`Rack "${location.code}" is not active`);
    }
    return location;
  }

  async createLocation(
    warehouseId: string,
    input: TCreateWarehouseLocationData,
  ): Promise<IWarehouseLocation> {
    const { binLocations } = await readInventorySettings(this.settings);
    if (!binLocations) {
      throw new BadRequestException(
        "Turn on rack / bin locations in the inventory settings first",
      );
    }
    await this.entity.require(warehouseId, { access: [] });
    await this.assertLocationCodeFree(warehouseId, input.code);
    return this.locationEntity.create({
      warehouseId,
      code: input.code,
      name: input.name ?? null,
      isActive: input.isActive ?? true,
    });
  }

  async updateLocation(
    warehouseId: string,
    locationId: string,
    input: TUpdateWarehouseLocationData,
  ): Promise<IWarehouseLocation> {
    const existing = await this.locationEntity.require(
      { id: locationId, warehouseId },
      { access: [] },
    );
    if (input.code !== undefined && input.code !== existing.code) {
      await this.assertLocationCodeFree(warehouseId, input.code);
    }
    return this.locationEntity.update(
      locationId,
      { ...input },
      undefined,
      { access: [] },
    );
  }

  async removeLocation(
    warehouseId: string,
    locationId: string,
  ): Promise<IMessageResponse> {
    const existing = await this.locationEntity.require(
      { id: locationId, warehouseId },
      { access: [] },
    );
    await this.assertNoStock({ locationId }, existing.code);
    await this.locationEntity.softDelete(locationId, undefined, { access: [] });
    return { message: "Rack deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private async firstActive(): Promise<WarehouseEntity | null> {
    const page = await this.entity.list(
      { page: 1, limit: 1, sortBy: "createdAt", sortOrder: "ASC" },
      { access: [{ type: "eq", column: "isActive", value: true }] },
    );
    return page.data[0] ?? null;
  }

  private async clearOtherDefaults(
    keepId: string,
    manager: EntityManager,
  ): Promise<void> {
    const tenantId = RequestContext.get("tenantId");
    await manager.getRepository(WarehouseEntity).update(
      {
        id: Not(keepId),
        isDefault: true,
        tenantId: tenantId ?? IsNull(),
      },
      { isDefault: false },
    );
  }

  private async assertCodeFree(code: string): Promise<void> {
    if (await this.entity.get({ code }, { access: [] })) {
      throw new ConflictException(`A warehouse with code "${code}" already exists`);
    }
  }

  private async assertLocationCodeFree(
    warehouseId: string,
    code: string,
  ): Promise<void> {
    if (await this.locationEntity.get({ warehouseId, code }, { access: [] })) {
      throw new ConflictException(
        `This warehouse already has a rack with code "${code}"`,
      );
    }
  }

  /** Stock has to be moved out before the place holding it can go. */
  private async assertNoStock(
    where: { warehouseId: string } | { locationId: string },
    label: string,
  ): Promise<void> {
    const held = await this.entityService
      .getRepository(StockBalanceEntity)
      .createQueryBuilder("balance")
      .where(where)
      .andWhere("balance.quantity <> 0")
      .getCount();
    if (held > 0) {
      throw new BadRequestException(
        `"${label}" still holds stock — transfer it out before deleting`,
      );
    }
  }
}
