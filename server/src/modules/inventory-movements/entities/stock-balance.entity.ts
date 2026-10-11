import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
// Type-only, with string relation targets below: the products and warehouses
// modules sit above this one and must not be imported at runtime.
import type { ProductEntity } from "../../products/entities/product.entity";
import type {
  WarehouseEntity,
  WarehouseLocationEntity,
} from "../../warehouses/entities";
import { BatchEntity } from "./batch.entity";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/**
 * What is in stock at one place: a product in a warehouse, on a rack (when
 * bins are used), of a batch (when the product is batch-tracked). A running
 * total kept by `StockLedgerService` — the ledger is the record, this is the
 * answer to "how many are there now".
 *
 * One row per place; the unique index folds the nullable rack and batch to a
 * fixed id (see the migration), which TypeORM cannot express here.
 */
@Entity("stock_balances")
@Index(["productId", "warehouseId"])
export class StockBalanceEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  quantity!: number;

  @ManyToOne("ProductEntity")
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @ManyToOne("WarehouseEntity", { nullable: true })
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity | null;

  @ManyToOne("WarehouseLocationEntity", { nullable: true })
  @JoinColumn({ name: "locationId" })
  location?: WarehouseLocationEntity | null;

  @ManyToOne(() => BatchEntity, { nullable: true })
  @JoinColumn({ name: "batchId" })
  batch?: BatchEntity | null;
}
