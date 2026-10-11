import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionAction,
  EProductSerialStatus,
  EResource,
  filtersFromListSchema,
  productSerialListQuerySchema,
  type IPaginatedResponse,
  type IProductSerial,
  type TProductSerialListQuery,
  type TUpdateProductSerialData,
} from "@payback-billing/contracts";
import { In, IsNull, type EntityManager, type FindOptionsWhere } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { ProductSerialEntity } from "./entities";

export const PRODUCT_SERIAL_QUERY: EntityQueryConfig = {
  alias: "productSerial",
  searchable: ["serialNo", "sourceNo", "billingNo"],
  sortable: ["createdAt", "updatedAt", "serialNo", "receivedAt", "soldAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(productSerialListQuerySchema),
};

/** Units received on one line of a document. */
export type TSerialReceipt = {
  productId: string;
  serials: string[];
  warehouseId: string;
  locationId?: string | null;
  /** Cost of one unit, in the base currency. */
  unitCost: number;
  sourceType: string;
  sourceId: string;
  sourceNo: string;
  receivedAt?: Date;
};

/** Units leaving on one line of a sales invoice. */
export type TSerialSale = {
  productId: string;
  productName: string;
  warehouseId: string;
  serialIds: string[];
  billingId: string;
  billingLineItemId: string;
  billingNo: string | null;
};

/**
 * The serial-numbered units. Documents call in here inside their own
 * transaction, beside the stock ledger: the ledger moves the quantity, this
 * records which units they were.
 */
@Injectable()
export class ProductSerialsService implements OnModuleInit {
  private readonly logger = new Logger(ProductSerialsService.name);
  private readonly entity: IBoundEntityService<ProductSerialEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      ProductSerialEntity,
      PRODUCT_SERIAL_QUERY,
    );
  }

  async onModuleInit() {
    // A unit comes and goes through documents — here it is only read, or
    // marked damaged.
    await this.permissions.ensureResource(EResource.PRODUCT_SERIALS, {
      actions: [EPermissionAction.READ, EPermissionAction.UPDATE],
    });
    ActivityLogRegistry.register({
      module: "product-serials",
      endpoints: ["/api/product-serials"],
      methods: ["PATCH"],
    });
  }

  list(
    query: TProductSerialListQuery,
  ): Promise<IPaginatedResponse<IProductSerial>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["product", "warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IProductSerial>>;
  }

  /** The list page's figures, over the units its filters match. */
  stats(query: TProductSerialListQuery) {
    const status = (value: EProductSerialStatus) =>
      countWhere(`"productSerial"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        inStock: status(EProductSerialStatus.IN_STOCK),
        sold: status(EProductSerialStatus.SOLD),
        damaged: status(EProductSerialStatus.DAMAGED),
      },
      { access: [] },
    );
  }

  /**
   * Marks a unit damaged, or back in stock after it was. A sold or returned
   * unit is not in the building, so there is nothing here to mark.
   */
  async update(
    id: string,
    input: TUpdateProductSerialData,
  ): Promise<IProductSerial> {
    const existing = await this.entity.require(id, { access: [] });
    if (
      existing.status !== EProductSerialStatus.IN_STOCK &&
      existing.status !== EProductSerialStatus.DAMAGED
    ) {
      throw new BadRequestException(
        `Serial ${existing.serialNo} is ${existing.status.toLowerCase()} — only a unit in the building can be marked`,
      );
    }
    return this.entity.update(
      id,
      {
        status: input.status,
        ...(input.notes !== undefined ? { notes: input.notes ?? null } : {}),
      },
      undefined,
      { access: [] },
    ) as Promise<IProductSerial>;
  }

  // ── Receiving ───────────────────────────────────────────────────────────

  /** Records the units a posted line brought in. */
  async receive(manager: EntityManager, input: TSerialReceipt): Promise<void> {
    if (input.serials.length === 0) return;
    const repository = manager.getRepository(ProductSerialEntity);

    const taken = await repository.find({
      where: this.scoped({
        productId: input.productId,
        serialNo: In(input.serials),
        deletedAt: IsNull(),
      }),
    });
    if (taken.length > 0) {
      throw new BadRequestException(
        `Serial number(s) already recorded for this product: ${taken
          .map((row) => row.serialNo)
          .join(", ")}`,
      );
    }

    for (const serialNo of input.serials) {
      await this.entityService.create(
        ProductSerialEntity,
        {
          productId: input.productId,
          serialNo,
          status: EProductSerialStatus.IN_STOCK,
          warehouseId: input.warehouseId,
          locationId: input.locationId ?? null,
          unitCost: input.unitCost,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          sourceNo: input.sourceNo,
          receivedAt: input.receivedAt ?? new Date(),
          billingId: null,
          billingLineItemId: null,
          billingNo: null,
          soldAt: null,
          notes: null,
        },
        undefined,
        manager,
      );
    }
  }

  /**
   * The receiving document was cancelled: its units are taken off the record.
   * Refused if any of them has since been sold or marked — the sale has to be
   * undone first, the way the stock reversal would refuse it.
   */
  async unreceive(
    manager: EntityManager,
    sourceType: string,
    sourceId: string,
  ): Promise<void> {
    const repository = manager.getRepository(ProductSerialEntity);
    const rows = await repository.find({
      where: this.scoped({ sourceType, sourceId, deletedAt: IsNull() }),
      lock: { mode: "pessimistic_write" },
    });
    const gone = rows.filter((row) => row.status !== EProductSerialStatus.IN_STOCK);
    if (gone.length > 0) {
      throw new BadRequestException(
        `Serial number(s) from this document are no longer in stock: ${gone
          .map((row) => `${row.serialNo} (${row.status.toLowerCase()})`)
          .join(", ")}`,
      );
    }
    const userId = RequestContext.get("userId");
    for (const row of rows) {
      row.deletedAt = new Date();
      if (userId) row.deletedByUserId = userId;
      await manager.save(row);
    }
  }

  // ── Selling ─────────────────────────────────────────────────────────────

  /**
   * Checks the units picked on a sales line without changing them — each has
   * to be this product's, in stock, and in the warehouse the line sells from.
   */
  async assertSellable(
    manager: EntityManager,
    input: Pick<TSerialSale, "productId" | "productName" | "warehouseId" | "serialIds">,
    options: { lock?: boolean } = {},
  ): Promise<ProductSerialEntity[]> {
    const ids = [...new Set(input.serialIds)];
    const rows = ids.length
      ? await manager.getRepository(ProductSerialEntity).find({
          where: this.scoped({
            id: In(ids),
            productId: input.productId,
            deletedAt: IsNull(),
          }),
          ...(options.lock
            ? { lock: { mode: "pessimistic_write" as const } }
            : {}),
        })
      : [];
    if (rows.length !== ids.length) {
      throw new BadRequestException(
        `One or more serial numbers picked for "${input.productName}" are not units of it`,
      );
    }
    const unusable = rows.filter(
      (row) =>
        row.status !== EProductSerialStatus.IN_STOCK ||
        row.warehouseId !== input.warehouseId,
    );
    if (unusable.length > 0) {
      throw new BadRequestException(
        `Serial number(s) of "${input.productName}" not in stock in this warehouse: ${unusable
          .map((row) => row.serialNo)
          .join(", ")}`,
      );
    }
    return rows;
  }

  /** Marks the picked units sold, on the invoice line they left on. */
  async sell(manager: EntityManager, input: TSerialSale): Promise<void> {
    const rows = await this.assertSellable(manager, input, { lock: true });
    const soldAt = new Date();
    for (const row of rows) {
      row.status = EProductSerialStatus.SOLD;
      row.billingId = input.billingId;
      row.billingLineItemId = input.billingLineItemId;
      row.billingNo = input.billingNo;
      row.soldAt = soldAt;
      this.stampUpdate(row);
      await manager.save(row);
    }
  }

  /**
   * The invoice was cancelled, refunded or deleted: its units are in stock
   * again. Returns how many came back.
   */
  async unsell(manager: EntityManager, billingId: string): Promise<number> {
    const rows = await manager.getRepository(ProductSerialEntity).find({
      where: this.scoped({
        billingId,
        status: EProductSerialStatus.SOLD,
        deletedAt: IsNull(),
      }),
      lock: { mode: "pessimistic_write" },
    });
    for (const row of rows) this.putBack(row);
    await manager.save(rows);
    return rows.length;
  }

  /**
   * A credit note names units that came back from the customer: they are in
   * stock again, in the warehouse the credit note returns them to.
   */
  async restock(
    manager: EntityManager,
    input: Pick<TSerialSale, "productId" | "productName" | "warehouseId" | "serialIds">,
  ): Promise<void> {
    const ids = [...new Set(input.serialIds)];
    if (ids.length === 0) return;
    const rows = await manager.getRepository(ProductSerialEntity).find({
      where: this.scoped({
        id: In(ids),
        productId: input.productId,
        deletedAt: IsNull(),
      }),
      lock: { mode: "pessimistic_write" },
    });
    const notSold = rows.filter((row) => row.status !== EProductSerialStatus.SOLD);
    if (rows.length !== ids.length || notSold.length > 0) {
      throw new BadRequestException(
        `Only sold units of "${input.productName}" can come back on a credit note`,
      );
    }
    for (const row of rows) {
      this.putBack(row);
      row.warehouseId = input.warehouseId;
    }
    await manager.save(rows);
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private putBack(row: ProductSerialEntity): void {
    row.status = EProductSerialStatus.IN_STOCK;
    row.billingId = null;
    row.billingLineItemId = null;
    row.billingNo = null;
    row.soldAt = null;
    this.stampUpdate(row);
  }

  /** The same condition, kept to this business's rows. */
  private scoped(
    where: FindOptionsWhere<ProductSerialEntity>,
  ): FindOptionsWhere<ProductSerialEntity> {
    const tenantId = RequestContext.get("tenantId");
    return tenantId ? { ...where, tenantId } : where;
  }

  private stampUpdate(row: ProductSerialEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }
}
