import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import type { PurchaseEntity } from "./purchase.entity";

@Entity("purchase_items")
@Index(["purchaseId"])
export class PurchaseItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  purchaseId!: string;

  @ManyToOne("PurchaseEntity", (purchase: PurchaseEntity) => purchase.items, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "purchaseId" })
  purchase?: PurchaseEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  /** The goods receipt line this invoices; `null` on a purchase bill. */
  @Column({ type: "uuid", nullable: true })
  goodsReceiptItemId!: string | null;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  /** The unit the line was entered in; `null` is the product's base unit. */
  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 6, default: 1, transformer: numericTransformer })
  unitFactor!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantity!: number;

  /** The supplier's rate for one `unit`, before discount and tax. */
  @Column({ type: "decimal", precision: 20, scale: 6, transformer: numericTransformer })
  unitCost!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  discountPercent!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  taxRate!: number;

  /** Printed retail price of one `unit` — set for a Third Schedule item. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  retailPrice!: number | null;

  /** Value excluding tax. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineSubtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  taxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineTotal!: number;

  @Column({ type: "varchar", length: 100, nullable: true })
  batchNo!: string | null;

  @Column({ type: "date", nullable: true })
  mfgDate!: string | null;

  @Column({ type: "date", nullable: true })
  expiryDate!: string | null;

  /** The serial / IMEI numbers received on the line, for a serial-tracked product. */
  @Column({ type: "jsonb", nullable: true })
  serials!: string[] | null;

  /** The batch the line went into — set when a purchase bill is posted. */
  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;
}
