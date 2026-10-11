import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import type { EStaffPayType } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { StaffEntity } from "./staff.entity";

/**
 * Money handed to a staff member. Recorded as-is — never capped or reconciled
 * against salary; the monthly slip only reports what was paid.
 */
@Entity("staff_payments")
export class StaffPaymentEntity extends GeneralBaseEntity {
  @Index()
  @Column({ type: "uuid" })
  staffId!: string;

  @ManyToOne(() => StaffEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "staffId" })
  staff?: StaffEntity;

  @Index()
  @Column({ type: "date" })
  paymentDate!: string;

  /**
   * How the member was paid when this was recorded. Null on payments older
   * than the column, which are read by what they carry instead.
   */
  @Column({ type: "varchar", length: 16, nullable: true })
  payType!: EStaffPayType | null;

  /** Hours worked — recorded only when paid at an hourly rate. */
  @Column({
    type: "decimal",
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  hours!: number | null;

  /**
   * What the work was worth: `hours` × the hourly rate of the day for hourly
   * staff, typed in for on-demand staff. Fixed staff take their monthly total
   * from `staff.salary` instead, so this stays null.
   */
  @Column({
    type: "decimal",
    precision: 20,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  totalAmount!: number | null;

  /** What was actually handed over. */
  @Column({
    type: "decimal",
    precision: 20,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  amount!: number;

  @Column({ type: "text", nullable: true })
  notes!: string | null;
}
