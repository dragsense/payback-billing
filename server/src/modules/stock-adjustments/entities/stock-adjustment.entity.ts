import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import {
  EStockAdjustmentReason,
  EStockAdjustmentStatus,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { StockAdjustmentItemEntity } from "./stock-adjustment-item.entity";

/** A correction to stock, with the reason for it. */
@Entity("stock_adjustments")
export class StockAdjustmentEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  adjustmentDate!: Date;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  @Column({
    type: "enum",
    enum: EStockAdjustmentReason,
    enumName: "stock_adjustments_reason_enum",
  })
  reason!: EStockAdjustmentReason;

  @Column({
    type: "enum",
    enum: EStockAdjustmentStatus,
    enumName: "stock_adjustments_status_enum",
    default: EStockAdjustmentStatus.DRAFT,
  })
  status!: EStockAdjustmentStatus;

  /** What happened — required, so every correction explains itself. */
  @Column({ type: "text" })
  notes!: string;

  /** The stock count this came from, if any. */
  @Column({ type: "uuid", nullable: true })
  stockCountId!: string | null;

  /** Net value of the change at cost, set when posted; negative is a loss. */
  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  totalValue!: number | null;

  @Column({ type: "timestamptz", nullable: true })
  postedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  postedByUserId!: string | null;

  /** Who signed it off, where it was above the approval limit. */
  @Column({ type: "uuid", nullable: true })
  approvedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => StockAdjustmentItemEntity, (item) => item.stockAdjustment)
  items?: StockAdjustmentItemEntity[];
}
