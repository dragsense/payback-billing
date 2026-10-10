import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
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
}
