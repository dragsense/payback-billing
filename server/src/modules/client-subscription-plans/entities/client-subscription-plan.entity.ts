import { Column, Entity } from "typeorm";
import {
  EClientSubscriptionBillingFrequency,
  EClientSubscriptionExpiry,
  EPaymentPreference,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/**
 * Production `clientSubscriptions` table (Payback) — plan catalog for
 * client-facing subscriptions (distinct from the business's own
 * `subscriptions`/`business_subscriptions`).
 */
@Entity("clientSubscriptions")
export class ClientSubscriptionPlanEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "boolean", default: true })
  enabled!: boolean;

  @Column({ type: "int", default: 0 })
  sortOrder!: number;

  @Column({ type: "varchar", length: 7, nullable: true })
  color!: string | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  price!: number | null;

  @Column({ type: "int", nullable: true })
  pricePeriod!: number | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  calculatedPrice!: number | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  signupFee!: number | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  cancellationFee!: number | null;

  @Column({ type: "decimal", precision: 5, scale: 2, nullable: true, default: 0, transformer: numericTransformer })
  discountPercentage!: number | null;

  /** Trial days before the first invoice — new for payback-billing. */
  @Column({ type: "int", nullable: true })
  trialPeriod!: number | null;

  @Column({
    type: "enum",
    enum: EClientSubscriptionBillingFrequency,
    enumName: "clientSubscriptions_billingfrequency_enum",
    nullable: true,
  })
  billingFrequency!: EClientSubscriptionBillingFrequency | null;

  @Column({
    type: "enum",
    enum: EClientSubscriptionExpiry,
    enumName: "clientSubscriptions_expiry_enum",
    nullable: true,
  })
  expiry!: EClientSubscriptionExpiry | null;

  @Column({ type: "jsonb", nullable: true })
  paymentPreference!: EPaymentPreference[] | null;

  @Column({ type: "int", nullable: true })
  billingStartDay!: number | null;

  @Column({ type: "boolean", default: false })
  prorate!: boolean;

  @Column({ type: "varchar", length: 5, nullable: true })
  annualFeeDate!: string | null;

  @Column({ type: "jsonb", nullable: true })
  settings!: Record<string, unknown> | null;

  @Column({ type: "jsonb", nullable: true })
  accessHours!: Record<string, unknown>[] | null;

  @Column({ type: "jsonb", nullable: true })
  accessFeatures!: Record<string, unknown>[] | null;

  @Column({ type: "text", nullable: true })
  termsAndConditions!: string | null;

  /** FBR fields — preserved on the row, not yet exposed via the API. */
  @Column({
    type: "varchar",
    length: 100,
    nullable: true,
    default: "Services",
  })
  saleType!: string | null;

  @Column({
    type: "varchar",
    length: 100,
    nullable: true,
    default: "Numbers, pieces, units",
  })
  uoM!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true, default: "9807.0000" })
  hsCode!: string | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, default: 5, transformer: numericTransformer })
  taxRate!: number | null;

  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "clientSubscriptions_billingcurrency_enum",
    default: ESubscriptionBillingCurrency.USD,
  })
  billingCurrency!: ESubscriptionBillingCurrency;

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
}
