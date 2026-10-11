import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { TStockPlace } from "../../inventory-movements";
import { ProductEntity } from "../../products/entities";
import type { StockAdjustmentEntity } from "./stock-adjustment.entity";

@Entity("stock_adjustment_items")
@Index(["stockAdjustmentId"])
export class StockAdjustmentItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  stockAdjustmentId!: string;

  @ManyToOne(
    "StockAdjustmentEntity",
    (stockAdjustment: StockAdjustmentEntity) => stockAdjustment.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "stockAdjustmentId" })
  stockAdjustment?: StockAdjustmentEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  /** A named rack / batch pins the line to that place; blank lets the system choose. */
  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;

  /** In base units: positive adds stock, negative removes it. */
  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantityChange!: number;

  /** Cost per base unit — what stock added is valued at, and what stock removed left at. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  unitCost!: number | null;

  /** Set when posted: the value of the change at cost. */
  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  value!: number | null;

  /** The racks and batches the change landed on — set when posted, so a cancel can undo it. */
  @Column({ type: "jsonb", nullable: true })
  places!: TStockPlace[] | null;
}
