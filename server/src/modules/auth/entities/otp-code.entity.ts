import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";

@Entity("auth_otp_codes")
export class OtpCodeEntity extends GeneralBaseEntity {
  @Index()
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: UserEntity;

  /**
   * SHA-256 of the emailed code (`hashToken`) — never the code itself. Null
   * on a two-factor challenge until an email code is asked for.
   */
  @Column({ type: "varchar", length: 64, nullable: true })
  code!: string | null;

  @Column({ type: "varchar", length: 30 })
  purpose!: string;

  @Index()
  @Column({ type: "varchar", length: 200, nullable: true })
  deviceId!: string | null;

  @Column({ type: "timestamptz" })
  expiresAt!: Date;

  @Column({ type: "boolean", default: false })
  isUsed!: boolean;

  /** Wrong codes tried — counted in the database so every instance sees them. */
  @Column({ type: "int", default: 0 })
  attempts!: number;

  /** Codes emailed for this challenge (a two-factor challenge resends in place). */
  @Column({ type: "int", default: 0 })
  sendCount!: number;

  @Column({ type: "timestamptz", nullable: true })
  lastSentAt!: Date | null;
}
