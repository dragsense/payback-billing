import { BadRequestException, Injectable } from "@nestjs/common";
import {
  EProductTrackingType,
  type IProduct,
} from "@payback-billing/contracts";
import type Decimal from "decimal.js";
import type { EntityManager } from "typeorm";
import { EntityService } from "../../common/database";
import { BatchEntity, type TDecimalInput } from "../inventory-movements";
import { toBaseQuantity, unitFactor } from "./lib/unit-conversion";
import { ProductsService } from "./products.service";

/** A line of a document that brings goods in, as it was typed. */
export type TIntakeLineInput = {
  productId: string;
  unit?: string | null;
  quantity: TDecimalInput;
  batchNo?: string | null;
  mfgDate?: Date | null;
  expiryDate?: Date | null;
};

/** The same line, checked against its product and the business's switches. */
export type TIntakeLine = {
  product: IProduct;
  /** `null` when the line is in the product's base unit. */
  unit: string | null;
  factor: Decimal;
  baseQuantity: Decimal;
  batchNo: string | null;
  mfgDate: string | null;
  expiryDate: string | null;
};

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

/**
 * The checks every stock-in line goes through, whichever document it is on —
 * an opening stock, a purchase bill: is the product a stock item, what does
 * its unit convert to, does it need a batch. Kept in one place so the
 * documents cannot drift apart.
 *
 * Nothing here looks at who the supplier is: a product is received from
 * whoever delivered it, linked to them or not.
 */
@Injectable()
export class StockIntakeService {
  constructor(
    private readonly entityService: EntityService,
    private readonly products: ProductsService,
  ) {}

  async resolveLine(
    input: TIntakeLineInput,
  ): Promise<TIntakeLine> {
    const product = await this.products.get(input.productId);
    if (!product.isActive) {
      throw new BadRequestException(`"${product.name}" is not active`);
    }
    if (!product.trackInventory) {
      throw new BadRequestException(
        `"${product.name}" is not a stock item — inventory is not tracked for it`,
      );
    }
    const batchTracked = product.trackingType === EProductTrackingType.BATCH;
    if (batchTracked && !input.batchNo?.trim()) {
      throw new BadRequestException(
        `"${product.name}" is tracked by batch — give its batch number`,
      );
    }

    const factor = unitFactor(product, input.unit);
    const baseQuantity = toBaseQuantity(input.quantity, factor);
    if (baseQuantity.lte(0)) {
      throw new BadRequestException(
        `The quantity of "${product.name}" is too small to count`,
      );
    }

    return {
      product,
      unit: factor.eq(1) ? null : (input.unit?.trim() ?? null),
      factor,
      baseQuantity,
      batchNo: batchTracked ? (input.batchNo?.trim() ?? null) : null,
      mfgDate: batchTracked ? toDateOnly(input.mfgDate) : null,
      expiryDate: batchTracked ? toDateOnly(input.expiryDate) : null,
    };
  }

  /** The batch a line goes into, created the first time its number is seen. */
  async resolveBatch(
    manager: EntityManager,
    line: {
      productId: string;
      batchNo: string | null;
      mfgDate: string | null;
      expiryDate: string | null;
    },
  ): Promise<string | null> {
    if (!line.batchNo) return null;

    const existing = await manager.getRepository(BatchEntity).findOne({
      where: { productId: line.productId, batchNo: line.batchNo },
    });
    if (existing) return existing.id;

    const created = await this.entityService.create(
      BatchEntity,
      {
        productId: line.productId,
        batchNo: line.batchNo,
        mfgDate: line.mfgDate,
        expiryDate: line.expiryDate,
      },
      undefined,
      manager,
    );
    return created.id;
  }
}
