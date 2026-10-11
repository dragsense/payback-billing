import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EPurchaseReturnStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { PurchaseEntity } from "../../purchases/entities";
import { SupplierEntity } from "../../suppliers/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { PurchaseReturnItemEntity } from "./purchase-return-item.entity";

/** Goods sent back to a supplier — a debit note. */
@Entity("purchase_returns")
@Index(["supplierId", "returnDate"])
export class PurchaseReturnEntity extends GeneralBaseEntity {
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

  /** The purchase invoice the goods came on, when known. */
  @Column({ type: "uuid", nullable: true })
  purchaseId!: string | null;

  @ManyToOne(() => PurchaseEntity, { nullable: true })
  @JoinColumn({ name: "purchaseId" })
  purchase?: PurchaseEntity | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  returnDate!: Date;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  @Column({ type: "varchar", length: 500 })
  reason!: string;

  @Column({
    type: "enum",
    enum: EPurchaseReturnStatus,
    enumName: "purchase_returns_status_enum",
    default: EPurchaseReturnStatus.DRAFT,
  })
  status!: EPurchaseReturnStatus;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  subtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  taxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount!: number;

  /** Taken off the linked invoice's outstanding amount. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  appliedAmount!: number;

  /** Left as a credit with the supplier. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  unappliedAmount!: number;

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

  @OneToMany(() => PurchaseReturnItemEntity, (item) => item.purchaseReturn)
  items?: PurchaseReturnItemEntity[];
}
