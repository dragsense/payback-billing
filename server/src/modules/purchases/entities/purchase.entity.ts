import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EPurchaseStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { SupplierEntity } from "../../suppliers/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { PurchaseItemEntity } from "./purchase-item.entity";

/**
 * A purchase invoice — what the supplier billed. Where the business does not
 * keep goods receipts separately it is the combined "purchase bill" and
 * receives the goods into stock itself (`receivesStock`).
 */
@Entity("purchases")
@Index(["supplierId"])
export class PurchaseEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  /** The currency every amount on the document is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  /** Its rate to the base currency on the document date; `null` in the base currency. */
  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  purchaseDate!: Date;

  @Column({ type: "uuid", nullable: true })
  supplierId!: string | null;

  @ManyToOne(() => SupplierEntity, { nullable: true })
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity | null;

  /** The supplier's own invoice number and date, as printed on it. */
  @Column({ type: "varchar", length: 100, nullable: true })
  supplierInvoiceNo!: string | null;

  @Column({ type: "date", nullable: true })
  supplierInvoiceDate!: string | null;

  /** The supplier's registration as it stood when the invoice was posted. */
  @Column({ type: "varchar", length: 20, nullable: true })
  supplierNtn!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  supplierStrn!: string | null;

  @Column({ type: "date", nullable: true })
  dueDate!: string | null;

  /** Purchase bill only — where the goods go. */
  @Column({ type: "uuid", nullable: true })
  warehouseId!: string | null;

  @ManyToOne(() => WarehouseEntity, { nullable: true })
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity | null;

  /** A purchase bill: posting it puts its lines into stock. */
  @Column({ type: "boolean", default: true })
  receivesStock!: boolean;

  @Column({
    type: "enum",
    enum: EPurchaseStatus,
    enumName: "purchases_status_enum",
    default: EPurchaseStatus.DRAFT,
  })
  status!: EPurchaseStatus;

  /** Value excluding tax. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  subtotal!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  salesTaxAmount!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  furtherTaxRate!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  furtherTaxAmount!: number;

  /** What is owed to the supplier for this invoice. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  paidAmount!: number;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  postedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  postedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => PurchaseItemEntity, (item) => item.purchase)
  items?: PurchaseItemEntity[];
}
