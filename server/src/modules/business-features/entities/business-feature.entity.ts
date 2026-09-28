import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { ESubscriptionFeatures } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import type { BusinessEntity } from "../../../common/base/business/entities/business.entity";

/**
 * Per-business overrides on top of whatever the plan grants.
 *
 * Its own table rather than two columns on `businesses`, because `businesses`
 * lives in `common/base` and a module-level concern cannot be reached from
 * there. One row per business — the unique key is what makes it a profile rather
 * than a log.
 *
 * `BusinessEntity` is a lazy string target with `import type` so this module
 * does not import the business module at runtime.
 */
@Entity("business_features")
@Index("uq_business_features_businessId", ["businessId"], { unique: true })
export class BusinessFeatureEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @ManyToOne("BusinessEntity", { onDelete: "CASCADE" })
  @JoinColumn({ name: "businessId" })
  business?: BusinessEntity;

  /** Granted on top of the plan. */
  @Column({
    type: "enum",
    enum: ESubscriptionFeatures,
    enumName: "subscriptions_features_enum",
    array: true,
    default: [],
  })
  includeFeatures!: ESubscriptionFeatures[];

  /** Withheld even though the plan grants them. */
  @Column({
    type: "enum",
    enum: ESubscriptionFeatures,
    enumName: "subscriptions_features_enum",
    array: true,
    default: [],
  })
  excludeFeatures!: ESubscriptionFeatures[];
}
