import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import type { CompanyEntity } from "../../companies/entities/company.entity";

/**
 * A client of one business — its portal user plus exactly one company.
 *
 * `companyId` is unique, so a company belongs to one client and a client has
 * one company. The same *user* may be a client of several businesses (one row
 * per tenant) and therefore own several companies.
 *
 * This column is also what a client company's NTN uniqueness is checked
 * through: unique per `tenantId`, never on `companies.ntn` directly.
 */
@Entity("clients")
@Index("uq_clients_companyId", ["companyId"], { unique: true })
export class ClientEntity extends GeneralBaseEntity {
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;

  @Column({ type: "uuid", nullable: true })
  companyId!: string | null;

  @ManyToOne("CompanyEntity", { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "companyId" })
  company?: CompanyEntity | null;
}
