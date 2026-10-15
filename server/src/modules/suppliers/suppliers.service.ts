import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  ESupplierStatus,
  filtersFromListSchema,
  supplierListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type ISupplier,
  type ISupplierProduct,
  type TCreateSupplierData,
  type TCreateSupplierProductData,
  type TCreateSupplierResponse,
  type TSupplierListQuery,
  type TSupplierProductListQuery,
  type TUpdateSupplierData,
  type TUpdateSupplierProductData,
} from "@payback-billing/contracts";
import { Not, type EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { ProductsService } from "../products";
import { SupplierEntity, SupplierProductEntity } from "./entities";

export const SUPPLIER_QUERY: EntityQueryConfig = {
  alias: "supplier",
  searchable: ["name", "code", "ntn", "strn", "phone", "contactPerson"],
  sortable: ["createdAt", "updatedAt", "name", "code"],
  defaultSort: { field: "name", order: "ASC" },
  filters: filtersFromListSchema(supplierListQuerySchema),
};

export const SUPPLIER_PRODUCT_QUERY: EntityQueryConfig = {
  alias: "supplierProduct",
  searchable: ["supplierItemCode", "supplierItemName", "product.name"],
  sortable: ["createdAt", "lastPurchaseDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    supplierId: { type: "eq", column: "supplierId" },
    productId: { type: "eq", column: "productId" },
  },
};

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

@Injectable()
export class SuppliersService implements OnModuleInit {
  private readonly logger = new Logger(SuppliersService.name);
  private readonly entity: IBoundEntityService<SupplierEntity>;
  private readonly linkEntity: IBoundEntityService<SupplierProductEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly numbers: NumberSeriesService,
    private readonly products: ProductsService,
  ) {
    this.entity = this.entityService.bind(SupplierEntity, SUPPLIER_QUERY);
    this.linkEntity = this.entityService.bind(
      SupplierProductEntity,
      SUPPLIER_PRODUCT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.SUPPLIERS);
    ActivityLogRegistry.register({
      module: "suppliers",
      endpoints: ["/api/suppliers"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TSupplierListQuery): Promise<IPaginatedResponse<ISupplier>> {
    return this.entity.list(query, { access: [] });
  }

  /** The list page's figures, over the suppliers its filters match. */
  stats(query: TSupplierListQuery) {
    return this.entity.stats(
      query,
      {
        active: countWhere(`"supplier"."status" = '${ESupplierStatus.ACTIVE}'`),
        blocked: countWhere(
          `"supplier"."status" = '${ESupplierStatus.BLOCKED}'`,
        ),
        registered: countWhere(`cardinality("supplier"."registeredWith") > 0`),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<ISupplier> {
    return this.entity.require(id, { access: [] });
  }

  /** The supplier carrying this code, if any — what an import matches rows on. */
  findByCode(code: string): Promise<SupplierEntity | null> {
    return this.entity.get({ code }, { access: [] });
  }

  async create(input: TCreateSupplierData): Promise<TCreateSupplierResponse> {
    const { code, lastAtlCheckDate, ...fields } = input;
    if (code) await this.assertCodeFree(code);

    const row = await this.entity.create(
      {
        ...fields,
        code: code ?? "",
        lastAtlCheckDate: toDateOnly(lastAtlCheckDate),
      },
      {
        // Numbered inside the create's transaction, so a failed create does
        // not use a number up.
        beforeCreate: async (data, manager) =>
          code
            ? data
            : {
                ...data,
                code: await this.numbers.next(NUMBER_SERIES.SUPPLIER, manager),
              },
      },
    );
    this.logger.log(`Supplier created: ${row.id}`);
    return { message: "Supplier created successfully", id: row.id };
  }

  async update(
    id: string,
    input: TUpdateSupplierData,
  ): Promise<TCreateSupplierResponse> {
    const existing = await this.entity.require(id, { access: [] });
    const { code, lastAtlCheckDate, ...fields } = input;
    if (code && code !== existing.code) await this.assertCodeFree(code);

    const row = await this.entity.update(
      id,
      {
        ...fields,
        // A blank code on edit keeps the one it has.
        ...(code ? { code } : {}),
        ...(lastAtlCheckDate !== undefined
          ? { lastAtlCheckDate: toDateOnly(lastAtlCheckDate) }
          : {}),
      },
      undefined,
      { access: [] },
    );
    this.logger.log(`Supplier updated: ${row.id}`);
    return { message: "Supplier updated successfully", id: row.id };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Supplier deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Supplier restored successfully" };
  }

  // ── Supplier ↔ product links (optional) ─────────────────────────────────

  async listProducts(
    supplierId: string,
    query: TSupplierProductListQuery,
  ): Promise<IPaginatedResponse<ISupplierProduct>> {
    await this.entity.require(supplierId, { access: [] });
    return this.linkEntity.list(
      { ...query, _relations: query._relations ?? ["product"] },
      { access: [{ type: "eq", column: "supplierId", value: supplierId }] },
    );
  }

  async addProduct(
    supplierId: string,
    input: TCreateSupplierProductData,
  ): Promise<ISupplierProduct> {
    await this.entity.require(supplierId, { access: [] });
    const product = await this.products.get(input.productId);
    if (
      await this.linkEntity.get(
        { supplierId, productId: input.productId },
        { access: [] },
      )
    ) {
      throw new ConflictException(
        `"${product.name}" is already linked to this supplier`,
      );
    }

    return this.linkEntity.create(
      {
        supplierId,
        productId: input.productId,
        supplierItemCode: input.supplierItemCode ?? null,
        supplierItemName: input.supplierItemName ?? null,
        leadTimeDays: input.leadTimeDays ?? null,
        isDefault: input.isDefault ?? false,
      },
      {
        afterCreate: async (saved, manager) => {
          if (saved.isDefault) await this.clearOtherDefaults(saved, manager);
        },
      },
    );
  }

  async updateProduct(
    supplierId: string,
    linkId: string,
    input: TUpdateSupplierProductData,
  ): Promise<ISupplierProduct> {
    await this.linkEntity.require({ id: linkId, supplierId }, { access: [] });
    return this.linkEntity.update(
      linkId,
      { ...input },
      {
        afterUpdate: async (saved, manager) => {
          if (input.isDefault === true) {
            await this.clearOtherDefaults(saved, manager);
          }
        },
      },
      { access: [] },
    );
  }

  /** Removing the link removes nothing else — past purchases keep their lines. */
  async removeProduct(
    supplierId: string,
    linkId: string,
  ): Promise<IMessageResponse> {
    await this.linkEntity.require({ id: linkId, supplierId }, { access: [] });
    await this.linkEntity.hardDelete(linkId, undefined, { access: [] });
    return { message: "Product unlinked from supplier" };
  }

  /**
   * A purchase invoice for this product was posted: where the supplier is
   * linked to it, the link remembers the rate and the day. No link is ever
   * created here — linking stays the user's choice.
   */
  async recordPurchase(
    manager: EntityManager,
    supplierId: string,
    productId: string,
    rate: number,
    date: Date,
  ): Promise<void> {
    await manager
      .getRepository(SupplierProductEntity)
      .update(
        { supplierId, productId },
        { lastPurchaseRate: rate, lastPurchaseDate: date },
      );
  }

  /** A product has one default supplier at most. */
  private async clearOtherDefaults(
    keep: SupplierProductEntity,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(SupplierProductEntity).update(
      { productId: keep.productId, id: Not(keep.id), isDefault: true },
      { isDefault: false },
    );
  }

  private async assertCodeFree(code: string): Promise<void> {
    if (await this.entity.get({ code }, { access: [] })) {
      throw new ConflictException(`A supplier with code "${code}" already exists`);
    }
  }
}
