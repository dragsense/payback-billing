import { Column, Entity } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/** New for payback-billing — inventory catalog item. */
@Entity("products")
export class ProductEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  sku!: string | null;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  unit!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0 })
  costPrice!: string;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0 })
  unitPrice!: string;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0 })
  quantityOnHand!: string;

  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true })
  reorderLevel!: string | null;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;
}
