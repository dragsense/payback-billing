import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { ESubscriptionFrequency } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { SubscriptionEntity } from "../../subscriptions/entities";
import { BusinessSubscriptionHistoryEntity } from "./business-subscription-history.entity";

/** Production `business_subscriptions` (Payback). */
@Entity("business_subscriptions")
@Index(["businessId", "subscriptionId"])
export class BusinessSubscriptionEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @Column({ type: "uuid" })
  subscriptionId!: string;

  @Column({ type: "boolean", default: false })
  isActive!: boolean;

  @Column({
    type: "enum",
    enum: ESubscriptionFrequency,
    enumName: "business_subscriptions_selectedfrequency_enum",
    nullable: true,
  })
  selectedFrequency?: ESubscriptionFrequency | null;

  @Column({ type: "varchar", length: 100, nullable: true, default: "UTC" })
  timezone?: string | null;

  /** When trial ends — first charge is scheduled at/after this instant. */
  @Column({ type: "timestamptz", nullable: true })
  trialEndsAt?: Date | null;

  @ManyToOne(() => BusinessEntity, { eager: true })
  @JoinColumn({ name: "businessId" })
  business!: BusinessEntity;

  @ManyToOne(() => SubscriptionEntity, { eager: true })
  @JoinColumn({ name: "subscriptionId" })
  subscription!: SubscriptionEntity;

  @OneToMany(
    () => BusinessSubscriptionHistoryEntity,
    (history) => history.businessSubscription,
  )
  history!: BusinessSubscriptionHistoryEntity[];
}
