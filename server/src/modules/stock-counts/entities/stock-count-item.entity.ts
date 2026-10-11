import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { BatchEntity } from "../../inventory-movements/entities";
import { ProductEntity } from "../../products/entities";
import { WarehouseLocationEntity } from "../../warehouses/entities";
import type { StockCountEntity } from "./stock-count.entity";

@Entity("stock_count_items")
@Index(["stockCountId"])
export class StockCountItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  stockCountId!: string;

  @ManyToOne(
    "StockCountEntity",
    (stockCount: StockCountEntity) => stockCount.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "stockCountId" })
  stockCount?: StockCountEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  @ManyToOne(() => WarehouseLocationEntity, { nullable: true })
  @JoinColumn({ name: "locationId" })
  location?: WarehouseLocationEntity | null;

  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;

  @ManyToOne(() => BatchEntity, { nullable: true })
  @JoinColumn({ name: "batchId" })
  batch?: BatchEntity | null;

  /** What the system held at this place when the count was started. */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  systemQty!: number;

  /** What was found; `null` until someone has counted the line. */
  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  countedQty!: number | null;
}
