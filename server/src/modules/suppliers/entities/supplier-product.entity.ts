import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import { SupplierEntity } from "./supplier.entity";

/**
 * An optional note that a supplier sells a product — their own code and name
 * for it, and what it last cost. Purchases never require one: a product can be
 * received from any supplier, linked or not.
 */
@Entity("supplier_products")
@Index(["supplierId"])
@Index(["productId"])
export class SupplierProductEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  supplierId!: string;

  @ManyToOne(() => SupplierEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "varchar", length: 100, nullable: true })
  supplierItemCode!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  supplierItemName!: string | null;

  /** Per base unit, from the last posted purchase invoice. System-set. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  lastPurchaseRate!: number | null;

  @Column({ type: "timestamptz", nullable: true })
  lastPurchaseDate!: Date | null;

  @Column({ type: "int", nullable: true })
  leadTimeDays!: number | null;

  /** The supplier reorder suggestions group this product under. */
  @Column({ type: "boolean", default: false })
  isDefault!: boolean;
}
