import { Column, Entity, Index } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * A category products are filed under. `products.category` holds the name —
 * not this row's id — so everything that reads a product's category (reports,
 * the dashboard, imports and backups) reads plain text; the service keeps the
 * two in step when a category is renamed.
 */
@Entity("product_categories")
@Index(["tenantId", "name"])
export class ProductCategoryEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;
}
