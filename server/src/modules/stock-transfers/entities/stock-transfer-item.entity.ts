import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { TStockPlace } from "../../inventory-movements";
import { ProductEntity } from "../../products/entities";
import type { StockTransferEntity } from "./stock-transfer.entity";

@Entity("stock_transfer_items")
@Index(["stockTransferId"])
export class StockTransferItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  stockTransferId!: string;

  @ManyToOne(
    "StockTransferEntity",
    (stockTransfer: StockTransferEntity) => stockTransfer.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "stockTransferId" })
  stockTransfer?: StockTransferEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  /** The unit the line was entered in; `null` is the product's base unit. */
  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 6, default: 1, transformer: numericTransformer })
  unitFactor!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantity!: number;

  /** The rack it goes onto in the destination, when racks are used. */
  @Column({ type: "uuid", nullable: true })
  toLocationId!: string | null;

  /** What one base unit was worth when it left — it arrives at the same cost. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  unitCost!: number | null;

  /** The racks and batches it left from — set on dispatch; batches travel with the goods. */
  @Column({ type: "jsonb", nullable: true })
  places!: TStockPlace[] | null;
}
