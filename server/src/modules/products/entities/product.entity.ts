import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EProductTrackingType } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { ProductCategoryEntity } from "./product-category.entity";
import { ProductUnitEntity } from "./product-unit.entity";

/** New for payback-billing — inventory catalog item. */
@Entity("products")
export class ProductEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  sku!: string | null;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  /** The base unit — the one stock is counted in. */
  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  purchaseUnit!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  saleUnit!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  costPrice!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  unitPrice!: number;

  /**
   * Total across every warehouse, in base units. Kept by `StockLedgerService`
   * alongside the per-place `stock_balances` — never written directly.
   */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  quantityOnHand!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  reorderLevel!: number | null;

  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  reorderQty!: number | null;

  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  minStock!: number | null;

  @Column({ type: "decimal", precision: 20, scale: 4, nullable: true, transformer: numericTransformer })
  maxStock!: number | null;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;

  @Column({ type: "varchar", length: 100, nullable: true })
  category!: string | null;

  /** The category the product is filed under; `category` keeps its name. */
  @Column({ type: "uuid", nullable: true })
  categoryId!: string | null;

  @ManyToOne("ProductCategoryEntity", {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "categoryId" })
  productCategory?: ProductCategoryEntity | null;

  /** Selling below this is flagged on the dashboard, not blocked. */
  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  minSalePrice!: number | null;

  /** Off for services — sold, but never counted. */
  @Column({ type: "boolean", default: true })
  trackInventory!: boolean;

  @Column({
    type: "enum",
    enum: EProductTrackingType,
    enumName: "products_trackingtype_enum",
    default: EProductTrackingType.NONE,
  })
  trackingType!: EProductTrackingType;

  /** Per base unit, from the last posted purchase. System-set. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  lastPurchaseRate!: number | null;

  /** Weighted average cost per base unit. System-set on every stock-in. */
  @Column({ type: "decimal", precision: 20, scale: 6, default: 0, transformer: numericTransformer })
  averageCost!: number;

  @OneToMany(() => ProductUnitEntity, (unit) => unit.product)
  units?: ProductUnitEntity[];
}
