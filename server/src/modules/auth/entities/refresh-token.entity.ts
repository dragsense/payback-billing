import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";

@Entity("refresh_tokens")
export class RefreshTokenEntity extends GeneralBaseEntity {
  @Index()
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: UserEntity;

  /** Opaque refresh token (or hash) stored in production column `token`. */
  @Column({ type: "varchar" })
  token!: string;

  /** "rotated" once spent by a refresh — a replay after that is theft. */
  @Column({ type: "varchar", nullable: true })
  lastToken!: string | null;

  @Column({ type: "timestamp" })
  expiresAt!: Date;

  @Column({ type: "boolean", default: false })
  revoked!: boolean;

  isExpired(): boolean {
    return this.expiresAt.getTime() <= Date.now();
  }

  isValid(): boolean {
    return !this.revoked && !this.isExpired();
  }
}
