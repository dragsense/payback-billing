import { Column, Entity } from "typeorm";
import {
  EIntegrationType,
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

@Entity("subscriptions")
export class SubscriptionEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({
    type: "enum",
    enum: ESubscriptionStatus,
    enumName: "subscriptions_status_enum",
    default: ESubscriptionStatus.ACTIVE,
  })
  status!: ESubscriptionStatus;

  @Column({ type: "int", nullable: true })
  sortOrder!: number | null;

  @Column({ type: "varchar", length: 7, nullable: true })
  color!: string | null;

  @Column({ type: "decimal", precision: 10, scale: 2, transformer: numericTransformer })
  price!: number;

  @Column({ type: "int", nullable: true })
  discountPercentage!: number | null;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  integrationFee!: number | null;

  @Column({ type: "int", nullable: true })
  yearlyDiscount!: number | null;

  @Column({
    type: "enum",
    enum: ESubscriptionFrequency,
    enumName: "subscriptions_frequency_enum",
    array: true,
    default: [ESubscriptionFrequency.MONTHLY],
  })
  frequency!: ESubscriptionFrequency[];

  @Column({
    type: "enum",
    enum: ESubscriptionFeatures,
    enumName: "subscriptions_features_enum",
    array: true,
  })
  features!: ESubscriptionFeatures[];

  /** Integrations (FBR / PRA) a business on this plan may add. Empty = none. */
  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "subscriptions_integrationtypes_enum",
    array: true,
    default: () => "'{}'",
  })
  integrationTypes!: EIntegrationType[];

  @Column({ type: "boolean", default: false })
  autoRenewal!: boolean;

  /**
   * Entitles the business to point a domain it owns at the app. Without it the
   * business is limited to a label under the platform domain.
   */
  @Column({ type: "boolean", default: false })
  supportsCustomDomain!: boolean;

  @Column({ type: "int", nullable: true })
  trialPeriod!: number | null;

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

  @Column({
    type: "varchar",
    length: 50,
    nullable: true,
    default: "9807.0000",
  })
  hsCode!: string | null;

  @Column({
    type: "decimal",
    precision: 10,
    scale: 2,
    nullable: true,
    default: 5,
    transformer: numericTransformer,
  })
  taxRate!: number | null;

  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "subscriptions_billingcurrency_enum",
    default: ESubscriptionBillingCurrency.USD,
  })
  billingCurrency!: ESubscriptionBillingCurrency;

  @Column({ type: "varchar", length: 100, nullable: true })
  sroNo!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  itemNo!: string | null;

  /**
   * Tax rates seeded onto every invoice this plan raises. Percentages
   * (0–100) of the subtotal, matching `billings` — they used to be free
   * text here, which meant the value had to be parsed at invoice time.
   */
@Column({
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  extraTax!: number | null;

@Column({
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  furtherTax!: number | null;

  /** % of the sales-tax (or FED) amount, deducted from the total. */
  @Column({
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  stWithheldAtSource!: number | null;

  /** % that **replaces** sales tax when set above zero. */
  @Column({
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  fedPayable!: number | null;

  /**
   * Free-form plan settings. `integrationTypes` holds the tax authorities this
   * plan's invoices are filed with — the platform files them, so they are its
   * own authorities from env.
   */
  @Column({ type: "jsonb", nullable: true })
  settings!: Record<string, unknown> | null;


}
