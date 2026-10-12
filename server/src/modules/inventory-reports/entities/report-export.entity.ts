import { Column, Entity, Index } from "typeorm";
import {
  EReportExportStatus,
  type EInventoryReport,
  type EReportGroup,
  type TInventoryReportQuery,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * A report too large to hand back at once: prepared in the background and
 * kept as a file. It belongs to the business it was asked for in — the tenant
 * column is what a download is checked against.
 */
@Entity("report_exports")
@Index(["tenantId", "createdByUserId", "createdAt"])
export class ReportExportEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 20 })
  group!: EReportGroup;

  @Column({ type: "varchar", length: 60 })
  report!: EInventoryReport;

  @Column({ type: "varchar", length: 255 })
  title!: string;

  /** The filters it was asked for with. */
  @Column({ type: "jsonb", nullable: true })
  query!: TInventoryReportQuery | null;

  @Column({ type: "varchar", length: 20, default: EReportExportStatus.PENDING })
  status!: EReportExportStatus;

  @Column({ type: "varchar", length: 255 })
  fileName!: string;

  /** Its key in storage, once the file is written. */
  @Column({ type: "varchar", length: 500, nullable: true })
  filePath!: string | null;

  @Column({ type: "int", default: 0 })
  fileSize!: number;

  @Column({ type: "int", default: 0 })
  rowCount!: number;

  /** Why it failed, when it did. */
  @Column({ type: "text", nullable: true })
  message!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  completedAt!: Date | null;
}
