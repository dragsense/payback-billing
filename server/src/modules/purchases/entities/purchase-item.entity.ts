import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import { PurchaseEntity } from "./purchase.entity";

/** New for payback-billing — one purchase's line items. */
@Entity("purchase_items")
@Index(["purchaseId"])
export class PurchaseItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  purchaseId!: string;

  @ManyToOne(() => PurchaseEntity, (purchase) => purchase.items, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "purchaseId" })
  purchase?: PurchaseEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity, { eager: true })
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  quantity!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  unitCost!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  totalCost!: number;
}
