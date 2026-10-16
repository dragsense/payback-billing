import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EBusinessStatus } from "@payback-billing/contracts";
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

  /**
   * Either a bare label served under the platform domain (`acme` →
   * `acme.paybackbilling.com`) or a whole domain the business owns
   * (`acme.com`). Never the platform domain itself — see `checkDomain`.
   */
  @Index("idx_business_domain", { unique: true })
  @Column({ type: "varchar", length: 255, nullable: true, unique: true })
  domain!: string | null;

  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;

  /**
   * Whether the business may be used at all.
   *
   * Distinct from its owner's `users.isActive`, which only blocks that one
   * login: suspending the business is meant to stop the whole tenant — every
   * staff member, its portal, its API keys — so it belongs on the business.
   */
  @Column({
    type: "enum",
    enum: EBusinessStatus,
    enumName: "businesses_status_enum",
    default: EBusinessStatus.ACTIVE,
  })
  @Index("idx_business_status")
  status!: EBusinessStatus;

  /**
   * The platform's own business — set by the seed, never by a form. At most
   * one (`uq_businesses_is_platform`), like the platform owner.
   */
  @Index("uq_businesses_is_platform", { unique: true, where: '"isPlatform" = true' })
  @Column({ type: "boolean", default: false })
  isPlatform!: boolean;
}
