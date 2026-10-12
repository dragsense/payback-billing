import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import {
  ESupplierPaymentMethod,
  ESupplierPaymentStatus,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { SupplierEntity } from "../../suppliers/entities";
import { SupplierPaymentAllocationEntity } from "./supplier-payment-allocation.entity";

/**
 * Money paid to a supplier. It settles `amount` plus the income tax withheld
 * from it; what is not allocated to an invoice stays as an advance.
 */
@Entity("supplier_payments")
@Index(["supplierId", "paymentDate"])
export class SupplierPaymentEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  /** The currency every amount on the document is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  /** Its rate to the base currency on the document date; `null` in the base currency. */
  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  @Column({ type: "uuid" })
  supplierId!: string;

  @ManyToOne(() => SupplierEntity)
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  paymentDate!: Date;

  @Column({
    type: "enum",
    enum: ESupplierPaymentMethod,
    enumName: "supplier_payments_method_enum",
    default: ESupplierPaymentMethod.CASH,
  })
  method!: ESupplierPaymentMethod;

  @Column({ type: "varchar", length: 50, nullable: true })
  chequeNo!: string | null;

  @Column({ type: "date", nullable: true })
  chequeDate!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  reference!: string | null;

  /** The cash or bank account the money moved through, when one was named. */
  @Column({ type: "uuid", nullable: true })
  cashAccountId!: string | null;

  /** What was actually paid out. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  amount!: number;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 0, transformer: numericTransformer })
  withholdingTaxRate!: number;

  /** Income tax withheld — settles the supplier's balance like money paid. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  withholdingTaxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  allocatedAmount!: number;

  /** The advance: `amount + withholdingTaxAmount − allocatedAmount`. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  unallocatedAmount!: number;

  @Column({
    type: "enum",
    enum: ESupplierPaymentStatus,
    enumName: "supplier_payments_status_enum",
    default: ESupplierPaymentStatus.DRAFT,
  })
  status!: ESupplierPaymentStatus;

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

  @OneToMany(
    () => SupplierPaymentAllocationEntity,
    (allocation) => allocation.supplierPayment,
  )
  allocations?: SupplierPaymentAllocationEntity[];
}
