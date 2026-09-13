import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { FileUploadEntity } from "../../../common/file-upload/entities/file-upload.entity";
import {
  EBillingStatus,
  EBillingType,
  EScheduleFrequency,
  ESubscriptionBillingCurrency,
  type TBillingAdditionalInformation,
  type TBillingInvoiceSettings,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import type { BillingIntegrationStatusEntity } from "../../business-integrations/entities/billing-integration-status.entity";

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

  @Column({ type: "varchar", length: 50, nullable: true })
  extraTax!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  furtherTax!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  stWithheldAtSource!: string | null;

  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, transformer: numericTransformer })
  bedTax!: number | null;

  /** Free-form label/value pairs shown on the invoice. */
  @Column({ type: "jsonb", nullable: true })
  additionalInformation!: TBillingAdditionalInformation | null;

  /** Per-invoice display toggles for sections of the generated invoice. */
  @Column({ type: "jsonb", nullable: true })
  invoiceSettings!: TBillingInvoiceSettings | null;

  @Column({ type: "uuid", nullable: true })
  recipientUserId!: string | null;

  @ManyToOne(() => UserEntity, { eager: true, nullable: true })
  @JoinColumn({ name: "recipientUserId" })
  recipientUser?: UserEntity | null;

  /** Staff user who recorded the payment (`pay()`) — for "collected amount" reporting. */
  @Column({ type: "uuid", nullable: true })
  collectedByUserId!: string | null;

  @OneToMany(
    "BillingIntegrationStatusEntity",
    (row: BillingIntegrationStatusEntity) => row.billing,
  )
  integrationStatuses?: BillingIntegrationStatusEntity[];

  /** Payment proof / receipts uploaded when paying — Payback `billing_documents` (max 10). */
  @ManyToMany(() => FileUploadEntity)
  @JoinTable({
    name: "billing_documents",
    joinColumn: { name: "billing_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "document_id", referencedColumnName: "id" },
  })
  documents?: FileUploadEntity[];
}
