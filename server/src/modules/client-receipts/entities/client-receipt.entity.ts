import {
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from "typeorm";
import {
  EClientReceiptStatus,
  EPaymentMethod,
} from "@payback-billing/contracts";
import { FileUploadEntity } from "../../../common/file-upload/entities/file-upload.entity";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { CompanyEntity } from "../../companies/entities";
import { ClientReceiptAllocationEntity } from "./client-receipt-allocation.entity";
import { ClientReceiptRefundEntity } from "./client-receipt-refund.entity";

/**
 * Money received from a client. What is not allocated to an invoice stays as
 * an advance.
 */
@Entity("client_receipts")
@Index(["companyId", "receiptDate"])
export class ClientReceiptEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  /** The client's company — who the invoices it settles are addressed to. */
  @Column({ type: "uuid" })
  companyId!: string;

  @ManyToOne(() => CompanyEntity)
  @JoinColumn({ name: "companyId" })
  company?: CompanyEntity;

  /** The currency every amount on the document is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  /** Its rate to the base currency on the document date; `null` in the base currency. */
  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  receiptDate!: Date;

  @Column({ type: "varchar", length: 30, default: EPaymentMethod.CASH })
  method!: EPaymentMethod;

  @Column({ type: "varchar", length: 50, nullable: true })
  chequeNo!: string | null;

  @Column({ type: "date", nullable: true })
  chequeDate!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  reference!: string | null;

  /** The cash or bank account the money moved through. */
  @Column({ type: "uuid", nullable: true })
  cashAccountId!: string | null;

  /** What was actually received. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  amount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  allocatedAmount!: number;

  /** Paid back to the client out of the advance. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  refundedAmount!: number;

  /** The advance: `amount − allocatedAmount − refundedAmount`. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  unallocatedAmount!: number;

  @Column({
    type: "enum",
    enum: EClientReceiptStatus,
    enumName: "client_receipts_status_enum",
    default: EClientReceiptStatus.DRAFT,
  })
  status!: EClientReceiptStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  postedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  postedByUserId!: string | null;

  /** Staff member who collected and posted this receipt. */
  @Column({ type: "uuid", nullable: true })
  collectedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(
    () => ClientReceiptAllocationEntity,
    (allocation) => allocation.clientReceipt,
  )
  allocations?: ClientReceiptAllocationEntity[];

  @OneToMany(() => ClientReceiptRefundEntity, (refund) => refund.clientReceipt)
  refunds?: ClientReceiptRefundEntity[];

  /** Payment proof belongs to the receipt, not to the invoices it settles. */
  @ManyToMany(() => FileUploadEntity)
  @JoinTable({
    name: "client_receipt_documents",
    joinColumn: { name: "client_receipt_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "document_id", referencedColumnName: "id" },
  })
  documents?: FileUploadEntity[];
}
