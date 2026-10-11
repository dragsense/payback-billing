import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EGoodsReceiptStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { SupplierEntity } from "../../suppliers/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { GoodsReceiptItemEntity } from "./goods-receipt-item.entity";

/** Goods received note — what actually arrived from a supplier. */
@Entity("goods_receipts")
@Index(["supplierId"])
export class GoodsReceiptEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  documentDate!: Date;

  @Column({ type: "uuid" })
  supplierId!: string;

  @ManyToOne(() => SupplierEntity)
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  /** The order being received, when every line is against the same one. */
  @Column({ type: "uuid", nullable: true })
  purchaseOrderId!: string | null;

  /** The supplier's own delivery challan number. */
  @Column({ type: "varchar", length: 100, nullable: true })
  supplierChallanNo!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  receivedBy!: string | null;

  @Column({
    type: "enum",
    enum: EGoodsReceiptStatus,
    enumName: "goods_receipts_status_enum",
    default: EGoodsReceiptStatus.DRAFT,
  })
  status!: EGoodsReceiptStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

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

  @OneToMany(() => GoodsReceiptItemEntity, (item) => item.goodsReceipt)
  items?: GoodsReceiptItemEntity[];
}
