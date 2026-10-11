import { Injectable } from "@nestjs/common";
import { IsNull, QueryFailedError, type EntityManager } from "typeorm";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { NumberSeriesEntity } from "./entities";

/** The document kinds that are numbered, with the prefix each starts out with. */
export const NUMBER_SERIES = {
  SUPPLIER: { documentType: "supplier", prefix: "SUP" },
  OPENING_STOCK: { documentType: "opening_stock", prefix: "OS" },
  GOODS_RECEIPT: { documentType: "goods_receipt", prefix: "GRN" },
  PURCHASE: { documentType: "purchase", prefix: "PI" },
  SUPPLIER_PAYMENT: { documentType: "supplier_payment", prefix: "SP" },
  PURCHASE_ORDER: { documentType: "purchase_order", prefix: "PO" },
  PURCHASE_RETURN: { documentType: "purchase_return", prefix: "PR" },
  STOCK_TRANSFER: { documentType: "stock_transfer", prefix: "ST" },
  STOCK_ADJUSTMENT: { documentType: "stock_adjustment", prefix: "SA" },
  STOCK_COUNT: { documentType: "stock_count", prefix: "SC" },
  LANDED_COST: { documentType: "landed_cost", prefix: "LC" },
} as const;

export type TNumberSeries = (typeof NUMBER_SERIES)[keyof typeof NUMBER_SERIES];

/**
 * Hands out document numbers — one gap-free sequence per business and
 * document kind. Invoice numbers are not issued here: they have their own
 * format settings in billing.
 */
@Injectable()
export class NumberSeriesService {
  constructor(private readonly entityService: EntityService) {}

  /**
   * The next number in the series, e.g. `OS-00007`. Pass the document's
   * transaction: the series row stays locked until it commits, so a rolled
   * back document does not burn a number and two documents never share one.
   */
  async next(series: TNumberSeries, manager: EntityManager): Promise<string> {
    const row = await this.lockSeries(series, manager);
    const number = row.nextNumber;
    row.nextNumber = number + 1;
    await manager.save(row);
    return `${row.prefix}-${String(number).padStart(row.padLength, "0")}`;
  }

  private async lockSeries(
    series: TNumberSeries,
    manager: EntityManager,
  ): Promise<NumberSeriesEntity> {
    const tenantId = RequestContext.get("tenantId");
    const find = () =>
      manager.getRepository(NumberSeriesEntity).findOne({
        where: {
          documentType: series.documentType,
          tenantId: tenantId ?? IsNull(),
        },
        lock: { mode: "pessimistic_write" },
      });

    const existing = await find();
    if (existing) return existing;

    try {
      // A savepoint, so losing the race to create the row does not abort the
      // caller's transaction.
      return await manager.transaction((nested) =>
        this.entityService.create(
          NumberSeriesEntity,
          {
            documentType: series.documentType,
            prefix: series.prefix,
            nextNumber: 1,
            padLength: 5,
          },
          undefined,
          nested,
        ),
      );
    } catch (error) {
      if (!this.isDuplicateKeyError(error)) throw error;
      const row = await find();
      if (row) return row;
      throw error;
    }
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === "23505"
    );
  }
}
