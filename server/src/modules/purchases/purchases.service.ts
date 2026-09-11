import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EPurchaseStatus,
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPurchase,
  type TCreatePurchaseData,
  type TCreatePurchaseResponse,
  type TPurchaseListQuery,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ProductsService } from "../products";
import { PurchaseEntity, PurchaseItemEntity } from "./entities";

export const PURCHASE_QUERY: EntityQueryConfig = {
  alias: "purchase",
  searchable: ["supplierName", "reference", "notes"],
  sortable: ["createdAt", "updatedAt", "purchaseDate", "totalAmount", "status"],
  defaultSort: { field: "purchaseDate", order: "DESC" },
  filters: {
    status: { type: "eq", column: "status" },
  },
};

export const PURCHASE_ITEM_QUERY: EntityQueryConfig = {
  alias: "purchaseItem",
  searchable: [],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "ASC" },
  filters: {
    purchaseId: { type: "eq", column: "purchaseId" },
  },
};

@Injectable()
export class PurchasesService implements OnModuleInit {
  private readonly logger = new Logger(PurchasesService.name);
  private readonly entity: IBoundEntityService<PurchaseEntity>;
  private readonly itemEntity: IBoundEntityService<PurchaseItemEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly products: ProductsService,
  ) {
    this.entity = this.entityService.bind(PurchaseEntity, PURCHASE_QUERY);
    this.itemEntity = this.entityService.bind(
      PurchaseItemEntity,
      PURCHASE_ITEM_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PURCHASES);
    ActivityLogRegistry.register({
      module: "purchases",
      endpoints: ["/api/purchases"],
      methods: ["POST", "PATCH"],
    });
  }

  list(query: TPurchaseListQuery): Promise<IPaginatedResponse<IPurchase>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["items", "items.product"] },
      { access: [] },
    );
  }

  async get(id: string): Promise<IPurchase> {
    const row = await this.entity.get(id, {
      access: [],
      _relations: ["items", "items.product"],
    });
    if (!row) throw new NotFoundException("Purchase not found");
    return row;
  }

  /** Creates PENDING — stock is only applied on `receive`. */
  async create(input: TCreatePurchaseData): Promise<TCreatePurchaseResponse> {
    for (const item of input.items) {
      await this.products.get(item.productId);
    }

    const totalAmount = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0,
    );

    const purchase = await this.entity.create({
      supplierName: input.supplierName ?? null,
      reference: input.reference ?? null,
      purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : new Date(),
      status: EPurchaseStatus.PENDING,
      totalAmount,
      notes: input.notes ?? null,
    });

    for (const item of input.items) {
      await this.itemEntity.create({
        purchaseId: purchase.id,
        productId: item.productId,
        quantity: item.quantity,
        unitCost: item.unitCost,
        totalCost: item.quantity * item.unitCost,
      });
    }

    this.logger.log(`Purchase created: ${purchase.id}`);
    return { message: "Purchase created successfully", id: purchase.id };
  }

  /** Applies stock IN for every line item and marks RECEIVED. */
  async receive(id: string): Promise<IMessageResponse> {
    const purchase = await this.get(id);
    if (purchase.status !== EPurchaseStatus.PENDING) {
      throw new BadRequestException("Only a pending purchase can be received");
    }

    for (const item of purchase.items ?? []) {
      await this.products.applyStockChange(
        item.productId,
        Number(item.quantity),
        EInventoryMovementType.PURCHASE_IN,
        { referenceType: "purchase", referenceId: purchase.id },
      );
    }

    await this.entity.update(id, { status: EPurchaseStatus.RECEIVED });
    this.logger.log(`Purchase received: ${id}`);
    return { message: "Purchase received successfully" };
  }

  async cancel(id: string): Promise<IMessageResponse> {
    const purchase = await this.get(id);
    if (purchase.status !== EPurchaseStatus.PENDING) {
      throw new BadRequestException("Only a pending purchase can be cancelled");
    }
    await this.entity.update(id, { status: EPurchaseStatus.CANCELLED });
    this.logger.log(`Purchase cancelled: ${id}`);
    return { message: "Purchase cancelled successfully" };
  }

  /** Received purchases already moved stock — cancel them instead. */
  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (row.status === EPurchaseStatus.RECEIVED) {
      throw new BadRequestException(
        "A received purchase can't be deleted — its stock is already booked",
      );
    }
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Purchase deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Purchase restored successfully" };
  }
}
