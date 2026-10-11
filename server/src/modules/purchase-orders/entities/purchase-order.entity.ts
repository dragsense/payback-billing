import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EPurchaseOrderStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { SupplierEntity } from "../../suppliers/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { PurchaseOrderItemEntity } from "./purchase-order-item.entity";

/** An order placed with a supplier. It moves no stock — receiving it does. */
@Entity("purchase_orders")
@Index(["supplierId"])
export class PurchaseOrderEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  /** The currency every amount on the document is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  /** Its rate to the base currency on the document date; `null` in the base currency. */
  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  @Column({ type: "uuid" })
  supplierId!: string;

  @ManyToOne(() => SupplierEntity)
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  orderDate!: Date;

  @Column({ type: "date", nullable: true })
  expectedDate!: string | null;

  @Column({ type: "uuid", nullable: true })
  warehouseId!: string | null;

  @ManyToOne(() => WarehouseEntity, { nullable: true })
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity | null;

  @Column({
    type: "enum",
    enum: EPurchaseOrderStatus,
    enumName: "purchase_orders_status_enum",
    default: EPurchaseOrderStatus.DRAFT,
  })
  status!: EPurchaseOrderStatus;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  subtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  taxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount!: number;

  @Column({ type: "text", nullable: true })
  terms!: string | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  approvedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  approvedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => PurchaseOrderItemEntity, (item) => item.purchaseOrder)
  items?: PurchaseOrderItemEntity[];
}
