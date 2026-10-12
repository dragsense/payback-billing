import { Column, Entity, Index } from "typeorm";
import {
  EBackupStatus,
  type EBackupType,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * A backup file of one kind — billings, products, a large report, … — kept
 * for the business that asked for it.
 *
 * There is one row per business per kind: a new backup replaces the last,
 * and a download removes the row and its file. One that nobody downloads is
 * removed by the nightly clean-up after a week.
 */
@Entity("backups")
@Index(["tenantId", "type"])
export class BackupEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 30 })
  type!: EBackupType;

  @Column({ type: "varchar", length: 20, default: EBackupStatus.PENDING })
  status!: EBackupStatus;

  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "varchar", length: 255 })
  fileName!: string;

  /** Its key in storage, once the file is written. */
  @Column({ type: "varchar", length: 500, nullable: true })
  filePath!: string | null;

  @Column({ type: "int", default: 0 })
  fileSize!: number;

  @Column({ type: "int", default: 0 })
  rowCount!: number;

  /** What it was asked for with — the module's own filters. */
  @Column({ type: "jsonb", nullable: true })
  filters!: Record<string, unknown> | null;

  /** Why it failed, when it did. */
  @Column({ type: "text", nullable: true })
  message!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  completedAt!: Date | null;
}
