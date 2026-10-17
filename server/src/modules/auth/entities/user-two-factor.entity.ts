import { Column, Entity, Index, JoinColumn, OneToOne } from "typeorm";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * A login's second-factor settings, one row per person. A business's paired
 * ADMIN shares its owner's credentials (`UserEntity.refUserId`), so it shares
 * this row too — keyed by the owner — or the same password would pass on one
 * host without the second step it needs on the other.
 *
 * Each method is its own switch: turning one on or off never touches the other.
 * Email codes are on by default — a person with no row yet is treated the
 * same (see `TwoFactorService`).
 */
@Entity("user_two_factor")
export class UserTwoFactorEntity extends GeneralBaseEntity {
  @Index("UQ_user_two_factor_user", { unique: true })
  @Column({ type: "uuid" })
  userId!: string;

  @OneToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user?: UserEntity;

  @Column({ type: "boolean", default: true })
  emailOtpEnabled!: boolean;

  @Column({ type: "timestamptz", nullable: true })
  emailOtpEnabledAt!: Date | null;

  @Column({ type: "boolean", default: false })
  totpEnabled!: boolean;

  @Column({ type: "timestamptz", nullable: true })
  totpEnabledAt!: Date | null;

  /** AES-256-GCM sealed base32 secret (`sealSecret`) — never sent out. */
  @Column({ type: "text", nullable: true, select: false })
  totpSecret!: string | null;

  /** Secret handed out by setup, waiting for its first code. */
  @Column({ type: "text", nullable: true, select: false })
  totpPendingSecret!: string | null;

  /** Last accepted 30s time step — a code is good once, not for its whole window. */
  @Column({ type: "bigint", nullable: true, select: false })
  totpLastStep!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  preferredMethod!: string | null;

  /** SHA-256 of each unused backup code; a used one is removed. */
  @Column({ type: "text", array: true, default: [], select: false })
  recoveryCodes!: string[];

  @Column({ type: "timestamptz", nullable: true })
  recoveryCodesGeneratedAt!: Date | null;

  /** Wrong second-step codes in a row, across challenges. */
  @Column({ type: "int", default: 0 })
  failedAttempts!: number;

  @Column({ type: "timestamptz", nullable: true })
  lockedUntil!: Date | null;
}
