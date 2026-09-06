import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EResource,
  type IPaginatedResponse,
  type TAdjustProductStockData,
  type TCreateProductData,
  type TCreateProductResponse,
  type TProductListQuery,
  type TUpdateProductData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { InventoryMovementsService } from "../inventory-movements";
import { ProductEntity } from "./entities";

export const PRODUCT_QUERY: EntityQueryConfig = {
  alias: "product",
  searchable: ["name", "sku", "description"],
  sortable: ["createdAt", "updatedAt", "name", "quantityOnHand", "unitPrice"],
  defaultSort: { field: "name", order: "ASC" },
  filters: {
    isActive: { type: "eq", column: "isActive" },
  },
};

@Injectable()
export class ProductsService implements OnModuleInit {
  private readonly logger = new Logger(ProductsService.name);
  private readonly entity: IBoundEntityService<ProductEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly movements: InventoryMovementsService,
  ) {
    this.entity = this.entityService.bind(ProductEntity, PRODUCT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PRODUCTS);
    ActivityLogRegistry.register({
      module: "products",
      endpoints: ["/api/products"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  async list(
    query: TProductListQuery,
  ): Promise<IPaginatedResponse<ProductEntity>> {
    const { lowStock, ...rest } = query;
    if (!lowStock) {
      return this.entity.list(rest, { access: [] });
    }
    // Low-stock is a computed comparison (quantityOnHand <= reorderLevel) —
    // filtered here rather than in the generic query builder.
    const page = await this.entity.list(
      { ...rest, limit: 1000 },
      { access: [] },
    );
    const filtered = page.data.filter(
      (p) =>
        p.reorderLevel != null &&
        Number(p.quantityOnHand) <= Number(p.reorderLevel),
    );
    return { ...page, data: filtered, total: filtered.length };
  }

  async get(id: string): Promise<ProductEntity> {
    const row = await this.entity.get(id, { access: [] });
    if (!row) throw new NotFoundException("Product not found");
    return row;
  }

  async create(input: TCreateProductData): Promise<TCreateProductResponse> {
    const row = await this.entity.create({
      name: input.name,
      sku: input.sku ?? null,
      description: input.description ?? null,
      unit: input.unit ?? null,
      costPrice: String(input.costPrice ?? 0),
      unitPrice: String(input.unitPrice ?? 0),
      quantityOnHand: "0",
      reorderLevel: input.reorderLevel != null ? String(input.reorderLevel) : null,
      isActive: input.isActive ?? true,
    });
    this.logger.log(`Product created: ${row.id}`);
    return { message: "Product created successfully", id: row.id };
  }

  async update(id: string, input: TUpdateProductData): Promise<TCreateProductResponse> {
    await this.get(id);
    const patch: Record<string, unknown> = { ...input };
    if (input.costPrice !== undefined) patch.costPrice = String(input.costPrice);
    if (input.unitPrice !== undefined) patch.unitPrice = String(input.unitPrice);
    if (input.reorderLevel !== undefined) {
      patch.reorderLevel = input.reorderLevel != null ? String(input.reorderLevel) : null;
    }
    const row = await this.entity.update(id, patch);
    this.logger.log(`Product updated: ${row.id}`);
    return { message: "Product updated successfully", id: row.id };
  }

  /** Manual correction — recorded as an ADJUSTMENT movement (signed delta). */
  async adjustStock(id: string, input: TAdjustProductStockData) {
    const product = await this.get(id);
    await this.applyStockChange(
      product.id,
      input.quantity,
      EInventoryMovementType.ADJUSTMENT,
      { notes: input.notes ?? null },
    );
    this.logger.log(`Product stock adjusted: ${id} (${input.quantity})`);
    return { message: "Stock adjusted successfully" };
  }

  /**
   * Signed delta to `quantityOnHand` (positive = stock in, negative = out),
   * with a matching `inventory_movements` row. Used by purchases (receive)
   * and billings (sale deduction) — never applied without a movement record.
   */
  async applyStockChange(
    productId: string,
    delta: number,
    type: EInventoryMovementType,
    ref?: { referenceType?: string | null; referenceId?: string | null; notes?: string | null },
  ): Promise<void> {
    if (delta === 0) return;
    const product = await this.get(productId);
    const next = Number(product.quantityOnHand) + delta;
    if (next < 0) {
      throw new BadRequestException(
        `Insufficient stock for "${product.name}" (have ${product.quantityOnHand}, need ${-delta})`,
      );
    }
    await this.entity.update(productId, { quantityOnHand: String(next) });
    await this.movements.record({
      productId,
      type,
      quantity: delta,
      referenceType: ref?.referenceType,
      referenceId: ref?.referenceId,
      notes: ref?.notes,
    });
  }
}
