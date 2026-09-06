import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessIntegrationEntity } from "../../business-integrations/entities";
import { ClientEntity } from "../../clients/entities";
import { ClientSubscriptionPlanEntity } from "../../client-subscription-plans/entities";
import { ClientSubscriptionHistoryEntity } from "./client-subscription-history.entity";

/**
 * Client's assignment to a plan — production `client_clientSubscriptions`
 * (Payback). Index is non-unique — old reassignments must stay possible.
 */
@Entity("client_clientSubscriptions")
@Index(["clientId", "clientSubscriptionId"])
export class ClientSubscriptionEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  clientId!: string;

  @Column({ type: "uuid" })
  clientSubscriptionId!: string;

  @Column({ type: "boolean", default: false })
  isActive!: boolean;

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

  /**
   * Which of the business's integrations (FBR / PRA / none) this client's
   * billings submit through — chosen at assignment time, not fixed on the
   * plan, since one business may file different clients differently.
   */
  @Column({ type: "uuid", nullable: true })
  businessIntegrationId?: string | null;

  @ManyToOne(() => BusinessIntegrationEntity, { eager: true, nullable: true })
  @JoinColumn({ name: "businessIntegrationId" })
  businessIntegration?: BusinessIntegrationEntity | null;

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
