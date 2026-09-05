import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
} from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import { FileUploadEntity } from "../../../common/file-upload/entities";

/**
 * Production `company_information` — linked to owner user only (Payback).
 * Not a relation on `businesses`.
 */
@Entity("company_information")
export class CompanyInformationEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50, nullable: true, unique: true })
  ntn!: string | null;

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

  @OneToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user?: UserEntity;
}
