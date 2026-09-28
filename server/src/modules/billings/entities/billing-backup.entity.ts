import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { EBillingBackupStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";

/** One generated backup bundle (zip of per-year Excel workbooks). */
@Entity("billing_backups")
export class BillingBackupEntity extends GeneralBaseEntity {
  /** Optional recipient filter — null backs up every billing in scope. */
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;

  /**
   * Narrower than `userId`: a backup taken from a company's own page covers
   * that company's billings only.
   */
  @Column({ type: "uuid", nullable: true })
  companyId!: string | null;

  @Column({ type: "varchar", length: 255 })
  fileName!: string;

  /** Storage key, not a filesystem path — read back via `StorageProvider`. */
  @Column({ type: "varchar", length: 500, default: "" })
  filePath!: string;

  @Column({ type: "bigint", default: 0 })
  fileSize!: number;

  @Column({ type: "date", nullable: true })
  startDate!: Date | null;

  @Column({ type: "date", nullable: true })
  endDate!: Date | null;

  @Column({
    type: "varchar",
    length: 50,
    default: EBillingBackupStatus.PENDING,
  })
  status!: EBillingBackupStatus;

  @Column({ type: "text", nullable: true })
  message!: string | null;

  /**
   * Billing filters applied when the backup was built — `status`, `type`,
   * `billingCurrency`, and ISO `issueDateFrom/To`, `dueDateFrom/To`.
   * `null` = every billing in scope.
   */
  @Column({ type: "jsonb", nullable: true })
  filters!: Record<string, string> | null;
}
