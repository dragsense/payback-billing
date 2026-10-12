import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import {
  EDataImportStatus,
  type EDataImportType,
  type IDataImportError,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
// The entity file itself, not the module's barrel: the migration CLI loads
// entities on their own, and the barrel would pull the whole module in.
import { FileUploadEntity } from "../../../common/file-upload/entities/file-upload.entity";

/**
 * One uploaded sheet and how its import went.
 *
 * Every import — the mapped ones and the FBR tax template — has a row here,
 * and the row names the stored file. That link is what lets the nightly
 * clean-up remove the file and the row together, whether the import finished,
 * failed, was cancelled or was simply abandoned after the upload.
 */
@Entity("data_imports")
@Index(["tenantId", "type", "createdAt"])
export class DataImportEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 30 })
  type!: EDataImportType;

  @Column({ type: "varchar", length: 20, default: EDataImportStatus.UPLOADED })
  status!: EDataImportStatus;

  /** The uploaded sheet in the file manager. `null` once it has been removed. */
  @Column({ type: "uuid", nullable: true })
  fileId!: string | null;

  @ManyToOne(() => FileUploadEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "fileId" })
  file?: FileUploadEntity | null;

  @Column({ type: "varchar", length: 255 })
  fileName!: string;

  @Column({ type: "int", default: 0 })
  fileSize!: number;

  /** The sheet's column headings, as they were read at upload. */
  @Column({ type: "jsonb", nullable: true })
  headers!: string[] | null;

  /** Field key → the sheet heading it is read from. */
  @Column({ type: "jsonb", nullable: true })
  mapping!: Record<string, string | null> | null;

  /** What the import was run with — the module's own switches. */
  @Column({ type: "jsonb", nullable: true })
  options!: Record<string, unknown> | null;

  @Column({ type: "int", default: 0 })
  totalRows!: number;

  @Column({ type: "int", default: 0 })
  processedRows!: number;

  @Column({ type: "int", default: 0 })
  successCount!: number;

  @Column({ type: "int", default: 0 })
  failedCount!: number;

  @Column({ type: "int", default: 0 })
  skippedCount!: number;

  /** The first rows that failed or were skipped, and why. */
  @Column({ type: "jsonb", default: () => "'[]'" })
  errors!: IDataImportError[];

  @Column({ type: "text", nullable: true })
  message!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  completedAt!: Date | null;
}
