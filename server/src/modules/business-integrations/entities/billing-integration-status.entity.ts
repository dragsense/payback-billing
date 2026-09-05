import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BillingEntity } from "../../billings/entities/billing.entity";

@Entity("billing_integration_statuses")
@Index(["billingId", "type"], { unique: true })
export class BillingIntegrationStatusEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  billingId!: string;

  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "business_integrations_type_enum",
  })
  type!: EIntegrationType;

  @Column({
    type: "enum",
    enum: EIntegrationSubmissionStatus,
    enumName: "billing_integration_statuses_status_enum",
  })
  status!: EIntegrationSubmissionStatus;

  @Column({ type: "timestamptz", nullable: true })
  submittedAt!: Date | null;

  @Column({ type: "jsonb", nullable: true })
  invoices!: string[] | null;

  @ManyToOne(() => BillingEntity, (billing) => billing.integrationStatuses, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "billingId" })
  billing?: BillingEntity;
}
