import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EStockTransferStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { StockTransferItemEntity } from "./stock-transfer-item.entity";

/** Stock moved from one warehouse to another. */
@Entity("stock_transfers")
export class StockTransferEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  transferDate!: Date;

  @Column({ type: "uuid" })
  fromWarehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "fromWarehouseId" })
  fromWarehouse?: WarehouseEntity;

  @Column({ type: "uuid" })
  toWarehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "toWarehouseId" })
  toWarehouse?: WarehouseEntity;

  @Column({
    type: "enum",
    enum: EStockTransferStatus,
    enumName: "stock_transfers_status_enum",
    default: EStockTransferStatus.DRAFT,
  })
  status!: EStockTransferStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  dispatchedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  dispatchedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  receivedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  receivedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => StockTransferItemEntity, (item) => item.stockTransfer)
  items?: StockTransferItemEntity[];
}
