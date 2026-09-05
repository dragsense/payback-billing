import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { ESubscriptionFeatures } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../entities";
import { UserEntity } from "../../users/entities/user.entity";

/**
 * Production `businesses` table (Payback) + billing-only include/exclude overrides.
 * No company_information relation — company is owned by userId (Payback).
 */
@Entity("businesses")
@Index("idx_business_tenant_id", ["tenantId"], { unique: true })
export class BusinessEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Index("idx_business_subdomain", { unique: true })
  @Column({ type: "varchar", length: 255, nullable: true, unique: true })
  subdomain!: string | null;

  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;

  /** Billing delta — not on production Payback businesses row historically. */
  @Column({
    type: "enum",
    enum: ESubscriptionFeatures,
    enumName: "subscriptions_features_enum",
    array: true,
    default: [],
  })
  includeFeatures!: ESubscriptionFeatures[];

  @Column({
    type: "enum",
    enum: ESubscriptionFeatures,
    enumName: "subscriptions_features_enum",
    array: true,
    default: [],
  })
  excludeFeatures!: ESubscriptionFeatures[];
}
