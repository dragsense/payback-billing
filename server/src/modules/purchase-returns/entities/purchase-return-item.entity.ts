import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { TStockPlace } from "../../inventory-movements";
import { ProductEntity } from "../../products/entities";
import type { PurchaseReturnEntity } from "./purchase-return.entity";

@Entity("purchase_return_items")
@Index(["purchaseReturnId"])
export class PurchaseReturnItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  purchaseReturnId!: string;

  @ManyToOne(
    "PurchaseReturnEntity",
    (purchaseReturn: PurchaseReturnEntity) => purchaseReturn.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "purchaseReturnId" })
  purchaseReturn?: PurchaseReturnEntity;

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

  /** The rate the supplier credits for one `unit`, before tax. */
  @Column({ type: "decimal", precision: 20, scale: 6, default: 0, transformer: numericTransformer })
  unitCost!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  taxRate!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineSubtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  taxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  lineTotal!: number;

  /** The racks and batches the goods left from — set when posted, so a cancel can put them back. */
  @Column({ type: "jsonb", nullable: true })
  places!: TStockPlace[] | null;
}
