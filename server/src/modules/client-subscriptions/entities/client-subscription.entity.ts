import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { ESubscriptionAssignmentStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { ClientEntity } from "../../clients/entities";
import { ClientSubscriptionPlanEntity } from "../../client-subscription-plans/entities";
import { ClientSubscriptionHistoryEntity } from "./client-subscription-history.entity";

/**
 * Client's assignment to a plan — production `client_clientSubscriptions`
 * (Payback). A client may hold several plans — one row per (client, plan).
 */
@Entity("client_clientSubscriptions")
@Index(["clientId", "clientSubscriptionId"])
export class ClientSubscriptionEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  clientId!: string;

  @Column({ type: "uuid" })
  clientSubscriptionId!: string;

  @Column({ type: "varchar", length: 20, default: ESubscriptionAssignmentStatus.ACTIVE })
  status!: ESubscriptionAssignmentStatus;

  @Column({ type: "timestamptz", nullable: true })
  startDate?: Date | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  timezone!: string | null;

  /** When trial ends — first charge is scheduled at/after this instant. */
  @Column({ type: "timestamptz", nullable: true })
  trialEndsAt?: Date | null;

  /** Paid-through date — access continues until this even after cancel. */
  @Column({ type: "timestamptz", nullable: true })
  accessUntil?: Date | null;

  @ManyToOne(() => ClientEntity, { eager: true })
  @JoinColumn({ name: "clientId" })
  client!: ClientEntity;

  @ManyToOne(() => ClientSubscriptionPlanEntity, { eager: true })
  @JoinColumn({ name: "clientSubscriptionId" })
  clientSubscription!: ClientSubscriptionPlanEntity;

  @OneToMany(
    () => ClientSubscriptionHistoryEntity,
    (history) => history.clientSubscription,
  )
  history!: ClientSubscriptionHistoryEntity[];
}
