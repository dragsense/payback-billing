import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import {
  EIntegrationEnvironment,
  EIntegrationSubmissionStatus,
  EIntegrationType,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BillingEntity } from "../../billings/entities/billing.entity";

/**
 * One billing filed, or to be filed, with one tax authority.
 *
 * Written when the billing is created for that authority, so the rate it files
 * at is fixed before the first submission; `status` stays null until one is
 * attempted. Later sends reuse the saved rate unless the user replaces it.
 */
@Entity("billing_tax_filings")
@Index(["billingId", "type", "environment"], { unique: true })
export class BillingTaxFilingEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  billingId!: string;

  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "business_integrations_type_enum",
  })
  type!: EIntegrationType;

  /**
   * The authority's live account, or its sandbox one. A sandbox row never marks the
   * billing filed and its numbers are only printed on a sandbox copy.
   */
  @Column({
    type: "enum",
    enum: EIntegrationEnvironment,
    enumName: "billing_tax_filings_environment_enum",
    default: EIntegrationEnvironment.PRODUCTION,
  })
  environment!: EIntegrationEnvironment;

  /** Null until a submission has been attempted. */
  @Column({
    type: "enum",
    enum: EIntegrationSubmissionStatus,
    enumName: "billing_tax_filings_status_enum",
    nullable: true,
  })
  status!: EIntegrationSubmissionStatus | null;

  /** The authority's currency when the rate was set. */
  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "business_integrations_currency_enum",
    nullable: true,
  })
  currency!: ESubscriptionBillingCurrency | null;

  /** Billing currency → `currency`. Null when the two are the same. */
  @Column({ type: "numeric", precision: 18, scale: 6, nullable: true })
  conversionRate!: number | null;

  @Column({ type: "timestamptz", nullable: true })
  submittedAt!: Date | null;

  @Column({ type: "jsonb", nullable: true })
  invoices!: string[] | null;

  /** The authority checked this invoice and accepted it. Reset on any edit. */
  @Column({ type: "boolean", default: false })
  verified!: boolean;

  @ManyToOne(() => BillingEntity, (billing) => billing.taxFilings, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "billingId" })
  billing?: BillingEntity;
}
