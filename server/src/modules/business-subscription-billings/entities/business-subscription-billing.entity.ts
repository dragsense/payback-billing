import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { ESubscriptionFrequency } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities";
import { BillingEntity } from "../../billings/entities";

/** Production `business_subscription_billings` (Payback). */
@Entity("business_subscription_billings")
@Index(["billingId"], { unique: true })
export class BusinessSubscriptionBillingEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessSubscriptionId!: string;

  @ManyToOne(() => BusinessSubscriptionEntity, {
    eager: true,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "businessSubscriptionId" })
  businessSubscription!: BusinessSubscriptionEntity;

  @Column({ type: "uuid" })
  billingId!: string;

  @ManyToOne(() => BillingEntity, { eager: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "billingId" })
  billing!: BillingEntity;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  initiatedAt!: Date;

  @Column({ type: "varchar", length: 100, nullable: true })
  timezone?: string | null;

  @Column({
    type: "enum",
    enum: ESubscriptionFrequency,
    enumName: "business_subscription_billings_selectedfrequency_enum",
    default: ESubscriptionFrequency.MONTHLY,
  })
  selectedFrequency!: ESubscriptionFrequency;
}
