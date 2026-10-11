import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EStaffPayType } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";

/** Production `staff` table (Payback). */
@Entity("staff")
export class StaffEntity extends GeneralBaseEntity {
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  specialization!: string | null;

  @Column({ type: "int", nullable: true })
  experience!: number | null;

  /**
   * Whether this staff member may use the business portal. Off keeps the
   * record and everything they collected; every portal request is turned away.
   */
  @Column({ type: "boolean", default: true })
  portalAccess!: boolean;

  /** How they are paid — a fixed monthly salary, by the hour, or per job. */
  @Index()
  @Column({ type: "varchar", length: 16, default: EStaffPayType.FIXED })
  payType!: EStaffPayType;

  /**
   * The current rate: monthly salary for fixed staff, per hour for hourly
   * staff, the usual rate for on-demand staff.
   */
  @Column({
    type: "decimal",
    precision: 20,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  salary!: number;

  /**
   * The currency they are paid in (ISO code). Null follows the default
   * currency in the business's settings.
   */
  @Column({ type: "varchar", length: 3, nullable: true })
  currency!: string | null;
}
