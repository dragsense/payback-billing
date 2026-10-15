import { Column, Entity, Index } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/** A category products relate to through `products.categoryId`. */
@Entity("product_categories")
@Index(["tenantId", "name"])
export class ProductCategoryEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;
}
