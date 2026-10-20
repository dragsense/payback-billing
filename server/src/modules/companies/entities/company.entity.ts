import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { ECompanyType, EIntegrationType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import { FileUploadEntity } from "../../../common/file-upload/entities";

/**
 * A company — the tax identity printed on an invoice, owned by a user.
 *
 * One **user** may own several companies. Each **client** and each **business**
 * has exactly one, enforced by unique keys on the rows that point here
 * (`clients.companyId`, `business_company.businessId`/`companyId`), and each
 * **integration** has its own, because a business can register separately with
 * FBR and PRA.
 *
 * The link lives on the referencing side rather than here, so this table stays
 * a plain value row and nothing about it changes when a new kind of owner is
 * added.
 *
 * NTN is deliberately **not** constrained on this table. It is checked through
 * the referencing row instead — unique per tenant among client companies,
 * unique globally among business companies (whose `tenantId` is null), and
 * unconstrained for integrations, where one business may file under the same
 * number with several authorities. `idx_companies_ntn` is for lookup only.
 */
@Entity("companies")
@Index("idx_companies_ntn", ["ntn"])
@Index("idx_companies_type", ["type"])
export class CompanyEntity extends GeneralBaseEntity {
  /**
   * Which side of an invoice this stands on. Everything billed is a `BUYER` —
   * client companies and business companies alike — and only those are offered
   * as a billing recipient or resolved by the Excel import. `SELLER` is only an
   * integration's filing identity.
   */
  @Column({
    type: "enum",
    enum: ECompanyType,
    enumName: "companies_type_enum",
    default: ECompanyType.BUYER,
  })
  type!: ECompanyType;

  /**
   * The tax authority this company is the taxpayer with.
   *
   * On a seller company it is the authority the business files under; on a buyer
   * company it is where an invoice raised against them has to be submitted.
   * Null means "not registered anywhere", and nothing is filed.
   */
  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "companies_integrationtype_enum",
    nullable: true,
  })
  @Index("idx_companies_integrationType")
  integrationType!: EIntegrationType | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  ntn!: string | null;

  /** Sales Tax Registration Number, printed on the invoice. */
  @Column({ type: "varchar", length: 50, nullable: true })
  strn!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  companyName!: string | null;

  @Column({ type: "text", nullable: true })
  companyAddress!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  companyPhoneNumber!: string | null;

  /** The company's own email, printed on invoices. */
  @Column({ type: "varchar", length: 255, nullable: true })
  companyEmail!: string | null;

  @Column({ type: "text", nullable: true })
  companyProvince!: string | null;

  @Column({ type: "text", nullable: true })
  companyCountry!: string | null;

  @Column({ type: "uuid", nullable: true })
  companyLogoId!: string | null;

  @ManyToOne(() => FileUploadEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "companyLogoId" })
  companyLogo?: FileUploadEntity | null;

  @Column({ type: "boolean", default: false })
  isRegistered!: boolean;

  @Column({ type: "text", nullable: true })
  bankNotes!: string | null;

  /**
   * The portal account that owns this company. Everything needing a *login* —
   * the payment email, the "can't pay your own invoice" check, the client
   * dashboard — hops through here, now that a billing names a company.
   */
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;
}
