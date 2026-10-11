import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { ProductEntity } from "./product.entity";

/**
 * Another unit a product is bought or sold in — "1 carton = 24 pcs" is
 * `unit: "carton"`, `factor: 24`. Stock itself is always in the base unit.
 */
@Entity("product_units")
@Index(["productId"])
export class ProductUnitEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne("ProductEntity", (product: ProductEntity) => product.units, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "varchar", length: 50 })
  unit!: string;

  /** Base units in one of this unit. */
  @Column({ type: "decimal", precision: 20, scale: 6, transformer: numericTransformer })
  factor!: number;
}
