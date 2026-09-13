import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EIntegrationType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import { FileUploadEntity } from "../../../common/file-upload/entities";

/**
 * Production `company_information` — linked to owner user only (Payback).
 * Not a relation on `businesses`.
 *
 * A user now has one row per profile: the default (`integrationType` null)
 * plus one per integration its business has enabled. NTN is unique per user
 * rather than globally — a client may carry the same NTN across its profiles,
 * but no other user may claim it (enforced in `CompanyInformationService`,
 * since "unique across users, repeatable within one" is not a DB constraint).
 */
@Entity("company_information")
@Index("idx_company_information_ntn", ["ntn"])
export class CompanyInformationEntity extends GeneralBaseEntity {
  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "company_information_integration_type_enum",
    nullable: true,
  })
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

  @Column({ type: "text", nullable: true })
  companyProvince!: string | null;

  @Column({ type: "text", nullable: true })
  companyCountry!: string | null;

  @Column({ type: "uuid", nullable: true })
  companyLogoId!: string | null;

  @ManyToOne(() => FileUploadEntity, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "companyLogoId" })
  companyLogo?: FileUploadEntity | null;

  @Column({ type: "boolean", default: false })
  isRegistered!: boolean;

  @Column({ type: "text", nullable: true })
  bankNotes!: string | null;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user?: UserEntity;
}
