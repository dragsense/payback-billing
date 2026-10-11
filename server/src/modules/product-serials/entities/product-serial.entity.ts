import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EProductSerialStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
// The entity files, not the module indexes — those modules sit above this one.
import { ProductEntity } from "../../products/entities/product.entity";
import { WarehouseEntity } from "../../warehouses/entities";

/**
 * One unit of a serial-tracked product. Quantities still live in the stock
 * ledger; this says *which* units they are, and traces each from the document
 * it came in on to the invoice it left on.
 */
@Entity("product_serials")
@Index(["productId", "status"])
@Index(["sourceType", "sourceId"])
@Index(["billingLineItemId"])
export class ProductSerialEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "varchar", length: 100 })
  serialNo!: string;

  @Column({
    type: "enum",
    enum: EProductSerialStatus,
    enumName: "product_serials_status_enum",
    default: EProductSerialStatus.IN_STOCK,
  })
  status!: EProductSerialStatus;

  @Column({ type: "uuid", nullable: true })
  warehouseId!: string | null;

  @ManyToOne(() => WarehouseEntity, { nullable: true })
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity | null;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  /** What the unit cost when it came in, in the base currency. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  unitCost!: number | null;

  /** The document it was received on: its kind, id and number. */
  @Column({ type: "varchar", length: 50, nullable: true })
  sourceType!: string | null;

  @Column({ type: "uuid", nullable: true })
  sourceId!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  sourceNo!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  receivedAt!: Date | null;

  /** The sales invoice it left on, and the line of it. */
  @Column({ type: "uuid", nullable: true })
  billingId!: string | null;

  @Column({ type: "uuid", nullable: true })
  billingLineItemId!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  billingNo!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  soldAt!: Date | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;
}
