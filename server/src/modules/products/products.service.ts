import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EPermissionExtraAction,
  EProductTrackingType,
  EResource,
  filtersFromListSchema,
  productListQuerySchema,
  type IPaginatedResponse,
  type IProduct,
  type TAdjustProductStockData,
  type TCreateProductData,
  type TCreateProductResponse,
  type TProductListQuery,
  type TUpdateProductData,
  type TQuery,
  type IMessageResponse,
} from "@payback-billing/contracts";
import type { EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import {
  countWhere,
  type AccessScope,
  type EntityQueryConfig,
} from "../../common/query";
import { StockLedgerService } from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { WarehousesService } from "../warehouses";
import { ProductEntity, ProductUnitEntity } from "./entities";

export const PRODUCT_QUERY: EntityQueryConfig = {
  alias: "product",
  searchable: ["name", "sku", "description"],
  sortable: ["createdAt", "updatedAt", "name", "quantityOnHand", "unitPrice"],
  defaultSort: { field: "name", order: "ASC" },
  filters: filtersFromListSchema(productListQuerySchema),
};

type TStockRef = {
  referenceType?: string | null;
  referenceId?: string | null;
  documentNo?: string | null;
  notes?: string | null;
};

@Injectable()
export class ProductsService implements OnModuleInit {
  private readonly logger = new Logger(ProductsService.name);
  private readonly entity: IBoundEntityService<ProductEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly ledger: StockLedgerService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
  ) {
    this.entity = this.entityService.bind(ProductEntity, PRODUCT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PRODUCTS, {
      extraActions: [
        EPermissionExtraAction.ADJUST_STOCK,
        EPermissionExtraAction.VIEW_COST,
      ],
    });
    ActivityLogRegistry.register({
      module: "products",
      endpoints: ["/api/products"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  /**
   * Low-stock compares two columns, so it goes in as a scope rather than a
   * declared filter.
   */
  private listAccess(lowStock?: boolean): AccessScope[] {
    return lowStock
      ? [
          {
            type: "custom",
            apply: (qb, alias) =>
              qb.andWhere(
                `${alias}.reorderLevel IS NOT NULL AND ${alias}.quantityOnHand <= ${alias}.reorderLevel`,
              ),
          },
        ]
      : [];
  }

  list(query: TProductListQuery): Promise<IPaginatedResponse<IProduct>> {
    const { lowStock, ...rest } = query;
    return this.entity.list(
      { ...rest, _relations: rest._relations ?? ["units"] },
      { access: this.listAccess(lowStock) },
    );
  }

  /** The list page's figures, over the products its filters match. */
  stats(query: TProductListQuery) {
    const { lowStock, ...rest } = query;
    return this.entity.stats(
      rest,
      {
        active: countWhere(`"product"."isActive" = true`),
        inactive: countWhere(`"product"."isActive" = false`),
        lowStock: countWhere(
          `"product"."reorderLevel" IS NOT NULL AND "product"."quantityOnHand" <= "product"."reorderLevel"`,
        ),
      },
      { access: this.listAccess(lowStock) },
    );
  }

  get(id: string, query: Partial<TQuery> = {}): Promise<IProduct> {
    return this.entity.require(id, {
      access: [],
      ...query,
      _relations: query._relations ?? ["units"],
    });
  }

  async create(input: TCreateProductData): Promise<TCreateProductResponse> {
    await this.assertPlace(input.defaultWarehouseId, input.defaultLocationId);
    const units = this.cleanUnits(input.units, input.unit);

    const row = await this.entity.create(
      {
        name: input.name,
        sku: input.sku ?? null,
        description: input.description ?? null,
        unit: input.unit ?? null,
        purchaseUnit: input.purchaseUnit ?? null,
        saleUnit: input.saleUnit ?? null,
        costPrice: input.costPrice ?? 0,
        unitPrice: input.unitPrice ?? 0,
        quantityOnHand: 0,
        averageCost: 0,
        reorderLevel: input.reorderLevel ?? null,
        reorderQty: input.reorderQty ?? null,
        minStock: input.minStock ?? null,
        maxStock: input.maxStock ?? null,
        isActive: input.isActive ?? true,
        category: input.category ?? null,
        minSalePrice: input.minSalePrice ?? null,
        weight: input.weight ?? null,
        trackInventory: input.trackInventory ?? true,
        trackingType: input.trackingType ?? EProductTrackingType.NONE,
        defaultWarehouseId: input.defaultWarehouseId ?? null,
        defaultLocationId: input.defaultLocationId ?? null,
      },
      {
        afterCreate: (saved, manager) =>
          this.replaceUnits(saved.id, units, manager),
      },
    );
    this.logger.log(`Product created: ${row.id}`);
    return { message: "Product created successfully", id: row.id };
  }

  async update(id: string, input: TUpdateProductData): Promise<TCreateProductResponse> {
    const existing = await this.get(id);
    const { units: unitsInput, ...fields } = input;

    // How stock is told apart can't change underneath stock that exists: the
    // batches or serials it would need were never recorded.
    const changesTracking =
      (fields.trackingType !== undefined &&
        fields.trackingType !== existing.trackingType) ||
      (fields.trackInventory !== undefined &&
        fields.trackInventory !== existing.trackInventory);
    if (changesTracking && Number(existing.quantityOnHand) !== 0) {
      throw new BadRequestException(
        "Inventory tracking can only be changed while the product has no stock",
      );
    }
    if (
      fields.defaultWarehouseId !== undefined ||
      fields.defaultLocationId !== undefined
    ) {
      await this.assertPlace(
        fields.defaultWarehouseId === undefined
          ? existing.defaultWarehouseId
          : fields.defaultWarehouseId,
        fields.defaultLocationId === undefined
          ? existing.defaultLocationId
          : fields.defaultLocationId,
      );
    }

    const patch: Record<string, unknown> = { ...fields };
    if (fields.reorderLevel !== undefined) {
      patch.reorderLevel = fields.reorderLevel ?? null;
    }
    const units =
      unitsInput === undefined
        ? undefined
        : this.cleanUnits(unitsInput, fields.unit ?? existing.unit);

    const row = await this.entity.update(id, patch, {
      afterUpdate: async (saved, manager) => {
        if (units) await this.replaceUnits(saved.id, units, manager);
      },
    });
    this.logger.log(`Product updated: ${row.id}`);
    return { message: "Product updated successfully", id: row.id };
  }

  /**
   * Manual correction — a signed quantity (positive adds, negative removes),
   * written to the stock ledger as an ADJUSTMENT at the product's default
   * warehouse.
   */
  async adjustStock(id: string, input: TAdjustProductStockData) {
    await this.inventorySettings.requireEnabled();
    const product = await this.get(id);
    if (!product.trackInventory) {
      throw new BadRequestException(
        `"${product.name}" is not a stock item — inventory is not tracked for it`,
      );
    }
    if (product.trackingType !== EProductTrackingType.NONE) {
      throw new BadRequestException(
        `"${product.name}" is tracked by batch or serial — its stock can't be adjusted as a plain quantity`,
      );
    }
    await this.moveStock(product, input.quantity, EInventoryMovementType.ADJUSTMENT, {
      referenceType: "adjustment",
      notes: input.notes ?? null,
    });
    this.logger.log(`Product stock adjusted: ${id} (${input.quantity})`);
    return { message: "Stock adjusted successfully" };
  }

  private async moveStock(
    product: IProduct,
    delta: number,
    type: EInventoryMovementType,
    ref?: TStockRef,
  ): Promise<void> {
    if (delta === 0) return;
    const warehouse = await this.warehouses.resolve(product.defaultWarehouseId);

    await this.entityService
      .getManager(ProductEntity)
      .transaction((manager) =>
        this.ledger.post(manager, {
          productId: product.id,
          warehouseId: warehouse.id,
          type,
          direction: delta > 0 ? "in" : "out",
          quantity: Math.abs(delta),
          // Stock added by hand has no purchase behind it, so it comes in at
          // what the product already costs.
          unitCost:
            delta > 0
              ? Number(product.averageCost) || Number(product.costPrice)
              : undefined,
          documentType: ref?.referenceType ?? "adjustment",
          documentNo: ref?.documentNo ?? null,
          referenceId: ref?.referenceId ?? null,
          notes: ref?.notes ?? null,
        }),
      );
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Product deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Product restored successfully" };
  }

  /** The default warehouse exists, and the default rack is one of its racks. */
  private async assertPlace(
    warehouseId: string | null | undefined,
    locationId: string | null | undefined,
  ): Promise<void> {
    if (!warehouseId) {
      if (locationId) {
        throw new BadRequestException(
          "Choose a default warehouse before a default rack",
        );
      }
      return;
    }
    await this.warehouses.get(warehouseId);
    if (locationId) await this.warehouses.requireLocation(warehouseId, locationId);
  }

  /** One row per unit name, and never the base unit itself. */
  private cleanUnits(
    units: TCreateProductData["units"],
    baseUnit: string | null | undefined,
  ): { unit: string; factor: number }[] {
    const seen = new Set<string>();
    const base = (baseUnit ?? "").trim().toLowerCase();
    const result: { unit: string; factor: number }[] = [];

    for (const row of units ?? []) {
      const key = row.unit.trim().toLowerCase();
      if (key === base) {
        throw new BadRequestException(
          `"${row.unit}" is the product's base unit — it needs no conversion`,
        );
      }
      if (seen.has(key)) {
        throw new BadRequestException(`The unit "${row.unit}" is listed twice`);
      }
      seen.add(key);
      result.push({ unit: row.unit.trim(), factor: row.factor });
    }
    return result;
  }

  private async replaceUnits(
    productId: string,
    units: { unit: string; factor: number }[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(ProductUnitEntity).delete({ productId });
    for (const row of units) {
      await this.entityService.create(
        ProductUnitEntity,
        { productId, unit: row.unit, factor: row.factor },
        undefined,
        manager,
      );
    }
  }
}
