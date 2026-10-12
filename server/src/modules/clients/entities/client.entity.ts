import { EClientType } from "@payback-billing/contracts";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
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

  /** What kind of customer this is — B2B, B2C and so on. */
  @Column({ type: "varchar", length: 20, default: EClientType.B2B })
  clientType!: EClientType;

  /**
   * Whether this client may use the business portal. Off keeps the client and
   * their billings; every portal request is turned away.
   */
  @Column({ type: "boolean", default: true })
  portalAccess!: boolean;

  /**
   * Whether the client may cancel their own subscription from the portal. Only
   * meaningful with `portalAccess` on, and stored off without it.
   */
  @Column({ type: "boolean", default: false })
  canCancelSubscription!: boolean;

  /**
   * What the client already owed on the day they were added — where their
   * ledger starts — in `openingBalanceCurrency`.
   */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  openingBalance!: number;

  @Column({ type: "varchar", length: 3, default: "PKR" })
  openingBalanceCurrency!: string;

  /**
   * The most the client may owe, in that same currency; `null` is no limit.
   * Only checked once the business has turned credit control on.
   */
  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  creditLimit!: number | null;

  /** Days an invoice is given before it is due. */
  @Column({ type: "int", default: 0 })
  paymentTermsDays!: number;
}
