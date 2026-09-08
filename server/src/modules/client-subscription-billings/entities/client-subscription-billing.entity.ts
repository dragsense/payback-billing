import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { BillingEntity } from "../../billings/entities";

/** Production `client_clientSubscription_billings` (Payback). */
@Entity("client_clientSubscription_billings")
@Index(["billingId"], { unique: true })
export class ClientSubscriptionBillingEntity extends GeneralBaseEntity {
  /** Legacy Payback column name; the API exposes it as `clientSubscriptionId`. */
  @Column({ name: "clientClientSubscriptionId", type: "uuid" })
  clientSubscriptionId!: string;

  @ManyToOne(() => ClientSubscriptionEntity, {
    eager: true,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "clientClientSubscriptionId" })
  clientSubscription!: ClientSubscriptionEntity;

  @Column({ type: "uuid" })
  billingId!: string;

  @ManyToOne(() => BillingEntity, { eager: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "billingId" })
  billing!: BillingEntity;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  initiatedAt!: Date;

  @Column({ type: "varchar", length: 100, nullable: true })
  timezone?: string | null;
}
