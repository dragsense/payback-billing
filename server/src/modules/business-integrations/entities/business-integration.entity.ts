import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import {
  EIntegrationType,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { encryptedTextTransformer } from "../../../common/encryption/db";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import type { CompanyEntity } from "../../companies/entities/company.entity";

/**
 * An integration is now provider + token + on/off only.
 *
 * Its company/tax profile used to be nine columns duplicated from the company
 * table; it points at one `SELLER` company instead — the identity the business
 * files under. Unlike a client or business company, an integration's NTN is
 * unconstrained: a business may file the same number with several authorities.
 */
@Entity("business_integrations")
@Index(["businessId", "type"], { unique: true })
export class BusinessIntegrationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "business_integrations_type_enum",
  })
  type!: EIntegrationType;

  /** The currency amounts are filed in with this authority. */
  @Column({
    type: "enum",
    enum: ESubscriptionBillingCurrency,
    enumName: "business_integrations_currency_enum",
    default: ESubscriptionBillingCurrency.USD,
  })
  currency!: ESubscriptionBillingCurrency;

  @Column({ type: "boolean", default: true })
  isEnabled!: boolean;

  /** Encrypted at rest when `DB_ENCRYPTION_ENABLED` is on. */
  @Column({
    type: "varchar",
    length: 512,
    nullable: true,
    select: false,
    transformer: encryptedTextTransformer,
  })
  token!: string | null;

  /** The token of the authority's sandbox account, encrypted like `token`. */
  @Column({
    type: "varchar",
    length: 512,
    nullable: true,
    select: false,
    transformer: encryptedTextTransformer,
  })
  testToken!: string | null;

  /** PRA's POS registration number, sent on every PRA invoice. Unused by FBR. */
  @Column({ type: "varchar", length: 32, nullable: true })
  posId!: string | null;

  /** The seller profile to file under. Null falls back to the business's company. */
  @Column({ type: "uuid", nullable: true })
  companyId!: string | null;

  @ManyToOne("CompanyEntity", { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "companyId" })
  company?: CompanyEntity | null;

  @ManyToOne(() => BusinessEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "businessId" })
  business?: BusinessEntity;
}
