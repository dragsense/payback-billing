import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import type { PurchaseOrderEntity } from "./purchase-order.entity";

@Entity("purchase_order_items")
@Index(["purchaseOrderId"])
export class PurchaseOrderItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  purchaseOrderId!: string;

  @ManyToOne(
    "PurchaseOrderEntity",
    (order: PurchaseOrderEntity) => order.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "purchaseOrderId" })
  purchaseOrder?: PurchaseOrderEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  /** The unit ordered in; `null` is the product's base unit. */
  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 6, default: 1, transformer: numericTransformer })
  unitFactor!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantity!: number;

  @Column({ type: "decimal", precision: 20, scale: 6, default: 0, transformer: numericTransformer })
  unitCost!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  discountPercent!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  taxRate!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineSubtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  taxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineTotal!: number;

  /** Accepted on posted goods receipts so far, in the line's own unit. */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  receivedQty!: number;
}
