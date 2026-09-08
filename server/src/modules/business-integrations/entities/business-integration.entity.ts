import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { EIntegrationType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { FileUploadEntity } from "../../../common/file-upload/entities";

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

  @Column({ type: "boolean", default: true })
  isEnabled!: boolean;

  @Column({ type: "varchar", length: 512, nullable: true, select: false })
  token!: string | null;

  /**
   * Own company/tax profile per integration (new for payback-billing) — a
   * business may register separately with FBR vs PRA, so this isn't shared
   * with `company_information`.
   */
  @Column({ type: "varchar", length: 50, nullable: true })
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

  @ManyToOne(() => BusinessEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "businessId" })
  business?: BusinessEntity;
}
