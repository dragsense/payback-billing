import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import type { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { CompanyEntity } from "./company.entity";

/**
 * Which company belongs to which business.
 *
 * A join row rather than a column on `businesses`, so the link sits with the
 * other company links and `businesses` stays untouched. Both sides are unique,
 * which is what makes it **one company per business** rather than a
 * many-to-many: a business has one company, and a company belongs to one
 * business.
 *
 * It is also where a business company's NTN uniqueness is checked from — those
 * companies carry a null `tenantId`, so their NTN is unique globally rather
 * than per tenant.
 *
 * `BusinessEntity` is a lazy string target with `import type` so this module
 * does not import the business module at runtime.
 */
@Entity("business_company")
@Index("uq_business_company_businessId", ["businessId"], { unique: true })
@Index("uq_business_company_companyId", ["companyId"], { unique: true })
export class BusinessCompanyEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @ManyToOne("BusinessEntity", { onDelete: "CASCADE" })
  @JoinColumn({ name: "businessId" })
  business?: BusinessEntity;

  @Column({ type: "uuid" })
  companyId!: string;

  @ManyToOne(() => CompanyEntity, { onDelete: "CASCADE", eager: true })
  @JoinColumn({ name: "companyId" })
  company?: CompanyEntity;
}
