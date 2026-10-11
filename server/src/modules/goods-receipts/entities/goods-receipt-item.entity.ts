import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import type { GoodsReceiptEntity } from "./goods-receipt.entity";

@Entity("goods_receipt_items")
@Index(["goodsReceiptId"])
export class GoodsReceiptItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  goodsReceiptId!: string;

  @ManyToOne(
    "GoodsReceiptEntity",
    (goodsReceipt: GoodsReceiptEntity) => goodsReceipt.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "goodsReceiptId" })
  goodsReceipt?: GoodsReceiptEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  /** The unit the line was entered in; `null` is the product's base unit. */
  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  /** Base units in one `unit`, as it stood when the line was saved. */
  @Column({ type: "decimal", precision: 20, scale: 6, default: 1, transformer: numericTransformer })
  unitFactor!: number;

  /** The order line this receives against, when there is one. */
  @Column({ type: "uuid", nullable: true })
  purchaseOrderItemId!: string | null;

  /** From the purchase order, when the receipt is against one. */
  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  orderedQty!: number | null;

  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  receivedQty!: number;

  /** Only this enters stock. */
  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  acceptedQty!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  rejectedQty!: number;

  @Column({ type: "varchar", length: 500, nullable: true })
  rejectReason!: string | null;

  /** What one `unit` is expected to cost — what the stock is valued at. */
  @Column({ type: "decimal", precision: 20, scale: 6, default: 0, transformer: numericTransformer })
  unitCost!: number;

  /** How much of `acceptedQty` a purchase invoice has since covered. */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  invoicedQty!: number;

  @Column({ type: "varchar", length: 100, nullable: true })
  batchNo!: string | null;

  @Column({ type: "date", nullable: true })
  mfgDate!: string | null;

  @Column({ type: "date", nullable: true })
  expiryDate!: string | null;

  /** The serial / IMEI numbers received on the line, for a serial-tracked product. */
  @Column({ type: "jsonb", nullable: true })
  serials!: string[] | null;

  /** The batch the line went into — set when the receipt is posted. */
  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;
}
