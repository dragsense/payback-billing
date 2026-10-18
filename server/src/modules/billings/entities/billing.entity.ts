import {
  Column,
  Entity,
  JoinTable,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from "typeorm";
import {
  EBillingStatus,
  EBillingType,
  ECreditNoteStatus,
  EReturnStatus,
  EScheduleFrequency,
  ESubscriptionBillingCurrency,
  type TBillingAdditionalInformation,
  type TBillingInvoiceSettings,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { FileUploadEntity } from "../../../common/file-upload/entities/file-upload.entity";
import { CompanyEntity } from "../../companies/entities";
import type { BillingTaxFilingEntity } from "../../business-integrations/entities/billing-tax-filing.entity";

/** Production `billings` table (Payback) — no FBR status columns. */
@Entity("billings")
export class BillingEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50, nullable: true })
  invoiceRef!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  externalRef!: string | null;

  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({
    type: "enum",
    enum: EBillingStatus,
    enumName: "billings_status_enum",
    default: EBillingStatus.PENDING,
  })
  status!: EBillingStatus;

  @Column({ type: "timestamptz", nullable: true })
  attemptedAt!: Date | null;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  amount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  paidAmount!: number | null;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  taxRate!: number;

  @Column({ type: "timestamptz" })
  issueDate!: Date;

  @Column({ type: "timestamptz" })
  dueDate!: Date;

  @Column({
    type: "enum",
    enum: EBillingType,
    enumName: "billings_type_enum",
  })
  type!: EBillingType;

  @Column({ type: "varchar", length: 100, nullable: true })
  otherType!: string | null;

  @Column({
    type: "enum",
    enum: EScheduleFrequency,
    enumName: "billings_recurrence_enum",
    nullable: true,
  })
  recurrence!: EScheduleFrequency | null;

  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "billings_billingcurrency_enum",
    default: ESubscriptionBillingCurrency.USD,
  })
  billingCurrency!: ESubscriptionBillingCurrency;

  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  /**
   * What `conversionRate` converts into: the business's default currency
   * when the rate was saved. Kept, so changing the default later does not
   * re-read old rates against the new one.
   */
  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "billings_billingcurrency_enum",
    nullable: true,
  })
  conversionCurrency!: ESubscriptionBillingCurrency | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "jsonb", nullable: true })
  reminderConfig!: Record<string, unknown> | null;

  @Column({ type: "boolean", default: false })
  enableReminder!: boolean;

  @Column({ type: "varchar", length: 255, nullable: true })
  paymentMethodId!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  paymentIntentId!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  hsCode!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  uoM!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  saleType!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  sroNo!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  itemNo!: string | null;

  /**
   * Tax rates, all percentages (0–100) — never flat amounts. What each is a
   * percentage of is set out in `calculateBillingTotals` in contracts, the one
   * place they are applied.
   */
  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  extraTax!: number | null;

  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  furtherTax!: number | null;

  /** % of the sales-tax (or FED) amount, deducted from the total. */
  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  stWithheldAtSource!: number | null;

  /** % of the subtotal. Shown on the invoice, never sent to the authority. */
  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, transformer: numericTransformer })
  bedTax!: number | null;

  /** % that **replaces** sales tax when set above zero. */
  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  fedPayable!: number | null;

  /** % of the subtotal, taken off the grand total. */
  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  discount!: number | null;

  /** Free-form label/value pairs shown on the invoice. */
  @Column({ type: "jsonb", nullable: true })
  additionalInformation!: TBillingAdditionalInformation | null;

  /** Per-invoice display toggles for sections of the generated invoice. */
  @Column({ type: "jsonb", nullable: true })
  invoiceSettings!: TBillingInvoiceSettings | null;

  /**
   * The company billed. This replaced `recipientUserId`: an invoice names a
   * company, not a person. Anything needing the portal account — the paid
   * email, the "can't pay your own invoice" check, the client dashboard —
   * hops through `company.userId`.
   */
  @Column({ type: "uuid", nullable: true })
  companyId!: string | null;

  // SET NULL: deleting a company must not cascade away its invoices, and must
  // not block the delete either — the invoice keeps its own stored amounts.
  @ManyToOne(() => CompanyEntity, {
    eager: true,
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "companyId" })
  company?: CompanyEntity | null;

  /** On a credit note: the invoice it returns against. */
  @Column({ type: "uuid", nullable: true })
  sourceBillingId!: string | null;

  /**
   * On a credit note: the invoice its credit was set against, and how much.
   * That amount is part of the invoice's `paidAmount`; the rest of the
   * credit is still the client's.
   */
  @Column({ type: "uuid", nullable: true })
  creditAppliedBillingId!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  creditAppliedAmount!: number;

  /**
   * On a credit note: how much of its credit is used, kept in step with
   * `paidAmount` and `creditAppliedAmount` by `BillingsService.syncCreditStatus`.
   * Null on anything else.
   */
  @Column({
    type: "enum",
    enum: ECreditNoteStatus,
    enumName: "billings_creditstatus_enum",
    nullable: true,
  })
  creditStatus!: ECreditNoteStatus | null;

  /**
   * On a sales invoice: how much of its goods came back on credit notes, by
   * quantity — kept by `BillingsService.syncReturnStatus`. Null while none.
   */
  @Column({
    type: "enum",
    enum: EReturnStatus,
    enumName: "billings_returnstatus_enum",
    nullable: true,
  })
  returnStatus!: EReturnStatus | null;

  @OneToMany(
    "BillingTaxFilingEntity",
    (row: BillingTaxFilingEntity) => row.billing,
  )
  taxFilings?: BillingTaxFilingEntity[];

  /** Supporting documents for this billing; payment proof belongs to receipts. */
  @ManyToMany(() => FileUploadEntity)
  @JoinTable({
    name: "billing_documents",
    joinColumn: { name: "billing_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "document_id", referencedColumnName: "id" },
  })
  documents?: FileUploadEntity[];
}
