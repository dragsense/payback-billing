import { Column, Entity, Index } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * A category products are filed under. A product points here by
 * `products.categoryId`, and `products.category` keeps this row's name as text
 * so everything that reads it (reports, the dashboard, imports and backups)
 * stays plain; the service keeps the two in step when a category is renamed.
 */
@Entity("product_categories")
@Index(["tenantId", "name"])
export class ProductCategoryEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;
}
