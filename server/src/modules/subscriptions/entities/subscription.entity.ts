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

  @Column({ type: "varchar", length: 50, nullable: true })
  extraTax!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  furtherTax!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  stWithheldAtSource!: string | null;
}
