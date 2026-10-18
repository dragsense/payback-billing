import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import {
  ESubscriptionAssignmentStatus,
  ESubscriptionFrequency,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { SubscriptionEntity } from "../../subscriptions/entities";
import { BusinessSubscriptionHistoryEntity } from "./business-subscription-history.entity";

/**
 * Production `business_subscriptions` (Payback). A business may only ever
 * have one non-deleted row — enforced by a partial unique index on
 * `businessId` (see migration `BusinessSubscriptionsUniquePerBusiness`).
 */
@Entity("business_subscriptions")
@Index(["businessId"], { unique: true, where: '"deletedAt" IS NULL' })
export class BusinessSubscriptionEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @Column({ type: "uuid" })
  subscriptionId!: string;

  @Column({ type: "varchar", length: 20, default: ESubscriptionAssignmentStatus.ACTIVE })
  status!: ESubscriptionAssignmentStatus;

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

  /** Paid-through date — access continues until this even after cancel. */
  @Column({ type: "timestamptz", nullable: true })
  accessUntil?: Date | null;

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
