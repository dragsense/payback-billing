import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { EClientSubscriptionStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { ClientSubscriptionEntity } from "./client-subscription.entity";

/** Production `client_clientSubscription_history` (Payback). */
@Entity("client_clientSubscription_history")
export class ClientSubscriptionHistoryEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  clientClientSubscriptionId!: string;

  @ManyToOne(
    () => ClientSubscriptionEntity,
    (clientSubscription) => clientSubscription.history,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "clientClientSubscriptionId" })
  clientSubscription!: ClientSubscriptionEntity;

  @Column({
    type: "enum",
    enum: EClientSubscriptionStatus,
    enumName: "client_clientSubscription_history_status_enum",
  })
  status!: EClientSubscriptionStatus;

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
