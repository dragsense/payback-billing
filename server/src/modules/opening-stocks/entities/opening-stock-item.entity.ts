import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { ProductEntity } from "../../products/entities";
import type { OpeningStockEntity } from "./opening-stock.entity";

@Entity("opening_stock_items")
@Index(["openingStockId"])
export class OpeningStockItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  openingStockId!: string;

  @ManyToOne(
    "OpeningStockEntity",
    (openingStock: OpeningStockEntity) => openingStock.items,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "openingStockId" })
  openingStock?: OpeningStockEntity;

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

  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantity!: number;

  /** Cost of one `unit`. */
  @Column({ type: "decimal", precision: 20, scale: 6, transformer: numericTransformer })
  unitCost!: number;

  /** `quantity × unitFactor` — what enters stock. */
  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  baseQuantity!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  lineValue!: number;

  @Column({ type: "varchar", length: 100, nullable: true })
  batchNo!: string | null;

  @Column({ type: "date", nullable: true })
  mfgDate!: string | null;

  @Column({ type: "date", nullable: true })
  expiryDate!: string | null;

  /** The serial / IMEI numbers received on the line, for a serial-tracked product. */
  @Column({ type: "jsonb", nullable: true })
  serials!: string[] | null;

  /** The batch the line went into — set when the document is posted. */
  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;
}
