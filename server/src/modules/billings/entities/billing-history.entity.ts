import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { EBillingHistoryAction } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BillingEntity } from "./billing.entity";

/** Append-only per-billing event log (status changes, payments, emails, …). */
@Entity("billing_history")
export class BillingHistoryEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  billingId!: string;

  @ManyToOne(() => BillingEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "billingId" })
  billing?: BillingEntity;

  /** What happened. `source` says who or what did it. */
  @Column({
    type: "enum",
    enum: EBillingHistoryAction,
    enumName: "billing_history_action_enum",
  })
  action!: EBillingHistoryAction;

  @Column({ type: "varchar", length: 100 })
  source!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  message?: string | null;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, unknown> | null;

  @Column({ type: "timestamptz", nullable: true })
  occurredAt?: Date | null;
}
