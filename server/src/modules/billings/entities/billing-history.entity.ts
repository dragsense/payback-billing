import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { EBillingStatus } from "@payback-billing/contracts";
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

  @Column({
    type: "enum",
    enum: EBillingStatus,
    enumName: "billing_history_status_enum",
  })
  status!: EBillingStatus;

  @Column({ type: "varchar", length: 100 })
  source!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  message?: string | null;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, unknown> | null;

  @Column({ type: "timestamptz", nullable: true })
  occurredAt?: Date | null;
}
