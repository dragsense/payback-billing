import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { FileUploadEntity } from "../../../common/file-upload";

/** Production `business_themes` table (Payback) — one row per business. */
@Entity("business_themes")
@Index("idx_business_theme_business_id", ["businessId"], { unique: true })
export class BusinessThemeEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  title!: string | null;

  @Column({ type: "uuid", nullable: true })
  logoLightId!: string | null;

  @ManyToOne(() => FileUploadEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "logoLightId" })
  logoLight?: FileUploadEntity | null;

  @Column({ type: "uuid", nullable: true })
  logoDarkId!: string | null;

  @ManyToOne(() => FileUploadEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "logoDarkId" })
  logoDark?: FileUploadEntity | null;

  @Column({ type: "uuid", nullable: true })
  faviconId!: string | null;

  @ManyToOne(() => FileUploadEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "faviconId" })
  favicon?: FileUploadEntity | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  primaryColorLight!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  primaryColorDark!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  secondaryColorLight!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  secondaryColorDark!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  fontFamily!: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  fontUrl!: string | null;
}
