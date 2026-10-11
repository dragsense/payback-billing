import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EStockCountStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { StockCountItemEntity } from "./stock-count-item.entity";

/** A physical count of one warehouse. */
@Entity("stock_counts")
export class StockCountEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  countDate!: Date;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  @Column({
    type: "enum",
    enum: EStockCountStatus,
    enumName: "stock_counts_status_enum",
    default: EStockCountStatus.DRAFT,
  })
  status!: EStockCountStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  /** The adjustment that posting the count raised, if it found differences. */
  @Column({ type: "uuid", nullable: true })
  stockAdjustmentId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  postedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  postedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => StockCountItemEntity, (item) => item.stockCount)
  items?: StockCountItemEntity[];
}
