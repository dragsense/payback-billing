import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { ESubscriptionStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessSubscriptionEntity } from "./business-subscription.entity";

/** Production `business_subscription_history` (Payback). */
@Entity("business_subscription_history")
export class BusinessSubscriptionHistoryEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessSubscriptionId!: string;

  @ManyToOne(
    () => BusinessSubscriptionEntity,
    (businessSubscription) => businessSubscription.history,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "businessSubscriptionId" })
  businessSubscription!: BusinessSubscriptionEntity;

  @Column({
    type: "enum",
    enum: ESubscriptionStatus,
    enumName: "business_subscription_history_status_enum",
  })
  status!: ESubscriptionStatus;

  @Column({ type: "varchar", length: 100 })
  source!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  message?: string | null;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, unknown> | null;

  @Column({ type: "timestamptz", nullable: true })
  occurredAt?: Date | null;

  @Column({ type: "timestamptz" })
  startDate!: Date;

  @Column({ type: "timestamptz", nullable: true })
  endDate?: Date | null;
}
